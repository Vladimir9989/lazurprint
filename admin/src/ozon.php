<?php

const OZON_PHOTO_MAX_BYTES = 12 * 1024 * 1024;
const OZON_PHOTO_MAX_COUNT = 8;
const OZON_IMAGE_TYPES = array('image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp');

function ozon_drafts_dir($user_id) {
    return rtrim(config('uploads_dir'), '/\\') . '/ozon/' . (int) $user_id;
}

function ozon_get_draft($dir) {
    $file = $dir . '/draft.json';
    if (!is_file($file)) {
        return null;
    }
    $draft = json_decode((string) file_get_contents($file), true);
    if (!is_array($draft)) {
        throw new RuntimeException('Не удалось прочитать черновик.');
    }
    return $draft;
}

function ozon_fields() {
    return array(
        'title' => array('Название товара', 'text', 250),
        'article' => array('Артикул', 'text', 100),
        'description' => array('Описание для карточки', 'textarea', 5000),
        'length' => array('Длина, мм', 'number'),
        'width' => array('Ширина, мм', 'number'),
        'height' => array('Высота или толщина, мм', 'number'),
        'weight' => array('Вес товара, г', 'number'),
        'box_length' => array('Длина, мм', 'number'),
        'box_width' => array('Ширина, мм', 'number'),
        'box_height' => array('Высота, мм', 'number'),
        'box_weight' => array('Вес с упаковкой, г', 'number'),
        'price' => array('Цена, ₽', 'number'),
    );
}

function ozon_read_fields($input) {
    $fields = array();
    foreach (ozon_fields() as $name => $field) {
        $value = isset($input[$name]) && is_string($input[$name]) ? trim($input[$name]) : '';
        if ($field[1] === 'number' && $value !== '') {
            $value = str_replace(',', '.', $value);
            if (!preg_match('/\A[0-9]{1,8}(?:\.[0-9]{1,2})?\z/', $value) || (float) $value <= 0) {
                throw new InvalidArgumentException('Укажи положительное число в поле «' . $field[0] . '».');
            }
        } elseif (isset($field[2]) && (preg_match('//u', $value) !== 1 || mb_strlen($value, 'UTF-8') > $field[2])) {
            throw new InvalidArgumentException('Проверь длину и символы в поле «' . $field[0] . '».');
        }
        $fields[$name] = $value;
    }
    if ($fields['title'] === '') {
        throw new InvalidArgumentException('Введи название товара.');
    }
    return $fields;
}

function ozon_store_draft($dir, $draft) {
    $draft['updated_at'] = time();
    $draft['version'] = bin2hex(random_bytes(8));
    $json = json_encode($draft, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    $tmp = $dir . '/' . $draft['version'] . '.tmp';
    if (@file_put_contents($tmp, $json) !== strlen($json) || !@rename($tmp, $dir . '/draft.json')) {
        @unlink($tmp);
        throw new RuntimeException('Не удалось сохранить черновик.');
    }
}

function ozon_photo_info($path) {
    $size = is_file($path) ? filesize($path) : false;
    $info = $size && $size <= OZON_PHOTO_MAX_BYTES ? @getimagesize($path) : false;
    if (!$info || !isset(OZON_IMAGE_TYPES[$info['mime']]) || $info[0] * $info[1] > 40000000) {
        throw new InvalidArgumentException('Подходит JPG, PNG или WebP до 12 МБ и 40 мегапикселей.');
    }
    return $info;
}

function ozon_upload_photo($dir, $file) {
    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new InvalidArgumentException('Не удалось принять фото. Проверь размер файла и попробуй ещё раз.');
    }
    $info = ozon_photo_info($file['tmp_name']);
    $name = bin2hex(random_bytes(12)) . '.' . OZON_IMAGE_TYPES[$info['mime']];
    if (!move_uploaded_file($file['tmp_name'], $dir . '/' . $name)) {
        throw new RuntimeException('Не удалось сохранить фото.');
    }
    return $name;
}

function ozon_prepare_photo($dir, $original, $key) {
    if ($key === '' || !function_exists('curl_init')) {
        throw new InvalidArgumentException('Обработка фото через RouterAI пока недоступна.');
    }
    $path = $dir . '/' . $original;
    $info = ozon_photo_info($path);
    $bytes = file_get_contents($path);
    if ($bytes === false) {
        throw new RuntimeException('Не удалось прочитать исходное фото.');
    }
    $request = array(
        'model' => 'google/gemini-2.5-flash-image',
        'modalities' => array('image', 'text'),
        'image_config' => array('aspect_ratio' => '3:4', 'image_size' => '1K'),
        'messages' => array(array('role' => 'user', 'content' => array(
            array('type' => 'text', 'text' => 'Edit this exact product photo for a marketplace. Replace only the background with pure white and improve the lighting. Preserve the actual product, its printed artwork, every letter, logo, color, shape and proportions. Show the entire product centered, without props, overlays, captions or watermarks.'),
            array('type' => 'image_url', 'image_url' => array('url' => 'data:' . $info['mime'] . ';base64,' . base64_encode($bytes))),
        ))),
    );
    $ch = curl_init('https://routerai.ru/api/v1/chat/completions');
    $response = '';
    curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => array('Authorization: Bearer ' . $key, 'Content-Type: application/json'),
        CURLOPT_POSTFIELDS => json_encode($request, JSON_THROW_ON_ERROR),
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 50,
        CURLOPT_WRITEFUNCTION => function ($ch, $chunk) use (&$response) {
            if (strlen($response) + strlen($chunk) > 18 * 1024 * 1024) {
                return 0;
            }
            $response .= $chunk;
            return strlen($chunk);
        },
    ));
    unset($bytes, $request);
    $ok = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curl_error = curl_errno($ch);
    curl_close($ch);
    if (!$ok || $status !== 200) {
        error_log('Ozon photo: RouterAI request failed, HTTP ' . $status . ', cURL ' . $curl_error);
        throw new RuntimeException('RouterAI не вернул обработанное фото. Исходник сохранён.');
    }
    $data = json_decode($response, true);
    $url = $data['choices'][0]['message']['images'][0]['image_url']['url'] ?? '';
    $parts = is_string($url) ? explode(',', $url, 2) : array();
    $image = isset($parts[1]) && strpos($parts[0], 'data:image/') === 0 ? base64_decode($parts[1], true) : false;
    $result = $image && strlen($image) <= OZON_PHOTO_MAX_BYTES ? @getimagesizefromstring($image) : false;
    if (!$result || !isset(OZON_IMAGE_TYPES[$result['mime']]) || $result[0] * $result[1] > 40000000) {
        throw new RuntimeException('RouterAI не вернул подходящее изображение. Исходник сохранён.');
    }
    $name = bin2hex(random_bytes(12)) . '.' . OZON_IMAGE_TYPES[$result['mime']];
    if (@file_put_contents($dir . '/' . $name, $image) !== strlen($image)) {
        @unlink($dir . '/' . $name);
        throw new RuntimeException('Не удалось сохранить обработанное фото.');
    }
    return $name;
}
