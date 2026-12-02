<?php

// Принимаем только части книги, которые создаёт ExcelJS для корзины.
// В письмо попадает заново упакованная книга без неизвестных ZIP-записей.
function readOrderWorkbook($upload)
{
    $maxBytes = 6 * 1024 * 1024;
    if (!is_array($upload) || ($upload['error'] ?? null) !== UPLOAD_ERR_OK
        || $upload['size'] > $maxBytes || !is_uploaded_file($upload['tmp_name'])
        || !class_exists('ZipArchive') || !class_exists('DOMDocument')) {
        return null;
    }

    $input = new ZipArchive();
    if ($input->open($upload['tmp_name'], ZipArchive::CHECKCONS) !== true) {
        return null;
    }
    $path = tempnam(sys_get_temp_dir(), 'lazur_xlsx_');
    if ($path === false) {
        $input->close();
        return null;
    }

    $output = new ZipArchive();
    $opened = false;
    try {
        $opened = $output->open($path, ZipArchive::OVERWRITE) === true;
        if (!$opened || $input->numFiles > 1500) {
            return null;
        }
        $seen = array();
        $unpacked = 0;
        for ($i = 0; $i < $input->numFiles; $i++) {
            $part = $input->statIndex($i);
            if ($part === false) {
                return null;
            }
            $name = $part['name'];
            $unpacked += $part['size'];
            if (isset($seen[$name]) || $unpacked > 20 * 1024 * 1024) {
                return null;
            }
            $seen[$name] = true;
            if (preg_match('~\A(?:_rels|docProps|xl(?:/(?:_rels|theme|media|worksheets(?:/_rels)?|drawings(?:/_rels)?))?)/\z~', $name) && $part['size'] === 0) {
                continue;
            }
            $image = preg_match('~\Axl/media/image[1-9]\d*\.(?:jpeg|jpg)\z~', $name);
            $xml = preg_match('~\A(?:\[Content_Types\]\.xml|_rels/\.rels|docProps/(?:app|core)\.xml|xl/(?:workbook\.xml|styles\.xml|sharedStrings\.xml|_rels/workbook\.xml\.rels|theme/theme1\.xml|worksheets/(?:sheet1\.xml|_rels/sheet1\.xml\.rels)|drawings/(?:drawing1\.xml|_rels/drawing1\.xml\.rels)))\z~', $name);
            if ((!$image && !$xml) || $part['size'] > ($image ? 160 * 1024 : 4 * 1024 * 1024)) {
                return null;
            }
            $contents = $input->getFromIndex($i);
            if ($contents === false || strlen($contents) !== $part['size']) {
                return null;
            }
            if ($image) {
                $info = @getimagesizefromstring($contents);
                if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] > 160 || $info[1] > 160) {
                    return null;
                }
            } else {
                $contents = cleanOrderXml($name, $contents);
                if ($contents === null) {
                    return null;
                }
            }
            if (!$output->addFromString($name, $contents)) {
                return null;
            }
        }
        foreach (array('[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/worksheets/sheet1.xml') as $required) {
            if (!isset($seen[$required])) {
                return null;
            }
        }
        $closed = $output->close();
        $opened = false;
        if (!$closed) {
            return null;
        }
        $file = file_get_contents($path);
        return $file !== false && strlen($file) <= $maxBytes ? $file : null;
    } finally {
        $input->close();
        if ($opened) {
            @$output->close();
        }
        @unlink($path);
    }
}

function cleanOrderXml($name, $contents)
{
    $xml = new DOMDocument();
    if (!@$xml->loadXML($contents, LIBXML_NONET) || $xml->doctype || !$xml->documentElement) {
        return null;
    }
    $xpath = new DOMXPath($xml);
    if ($xpath->query('//processing-instruction()')->length > 0) {
        return null;
    }
    foreach (iterator_to_array($xpath->query('//*[local-name()="extLst"]')) as $extension) {
        $extension->parentNode->removeChild($extension);
    }
    $blocked = array('definedName', 'externalReferences', 'oleObject', 'control', 'hyperlink', 'AlternateContent', 'legacyDrawing',
        'legacyDrawingHF', 'webPublishObjects', 'connections', 'customWorkbookView', 'customSheetView');
    foreach ($xml->getElementsByTagName('*') as $node) {
        if (in_array($node->localName, $blocked, true)) {
            return null;
        }
        if ($node->localName === 'Relationship') {
            $target = $node->getAttribute('Target');
            $type = $node->getAttribute('Type');
            $targets = array(
                '_rels/.rels' => '~\A(?:docProps/(?:app|core)\.xml|xl/workbook\.xml)\z~',
                'xl/_rels/workbook.xml.rels' => '~\A(?:worksheets/sheet1\.xml|theme/theme1\.xml|styles\.xml|sharedStrings\.xml)\z~',
                'xl/worksheets/_rels/sheet1.xml.rels' => '~\A\.\./drawings/drawing1\.xml\z~',
                'xl/drawings/_rels/drawing1.xml.rels' => '~\A\.\./media/image[1-9]\d*\.(?:jpg|jpeg)\z~'
            );
            if ($node->hasAttribute('TargetMode') || !isset($targets[$name]) || !preg_match($targets[$name], $target)
                || !preg_match('~\Ahttp://schemas\.openxmlformats\.org/(?:officeDocument/2006/relationships/(?:officeDocument|extended-properties|worksheet|theme|styles|sharedStrings|drawing|image)|package/2006/relationships/metadata/core-properties)\z~', $type)) {
                return null;
            }
        }
        if (in_array($node->localName, array('f', 'formula', 'formula1', 'formula2'), true)
            && ($node->localName !== 'f' || $node->hasAttributes()
                || !preg_match('~\A(?:E(\d{1,4})\*F\1|SUM\(G5:G\d{1,4}\))\z~', $node->textContent))) {
            return null;
        }
    }
    if ($name === '[Content_Types].xml' && !cleanOrderContentTypes($xml)) {
        return null;
    }
    $result = $xml->saveXML();
    return $result === false ? null : $result;
}

function cleanOrderContentTypes($xml)
{
    $prefix = 'application/vnd.openxmlformats-';
    $defaults = array(
        'rels' => $prefix . 'package.relationships+xml',
        'xml' => 'application/xml',
        'jpeg' => 'image/jpeg',
        'jpg' => 'image/jpeg'
    );
    $overrides = array(
        '/xl/workbook.xml' => 'officedocument.spreadsheetml.sheet.main',
        '/xl/worksheets/sheet1.xml' => 'officedocument.spreadsheetml.worksheet',
        '/xl/theme/theme1.xml' => 'officedocument.theme',
        '/xl/styles.xml' => 'officedocument.spreadsheetml.styles',
        '/xl/sharedStrings.xml' => 'officedocument.spreadsheetml.sharedStrings',
        '/xl/drawings/drawing1.xml' => 'officedocument.drawing',
        '/docProps/core.xml' => 'package.core-properties',
        '/docProps/app.xml' => 'officedocument.extended-properties'
    );
    foreach (iterator_to_array($xml->documentElement->childNodes) as $node) {
        if ($node->nodeType !== XML_ELEMENT_NODE) {
            continue;
        }
        $extension = $node->getAttribute('Extension');
        $part = $node->getAttribute('PartName');
        $type = $node->getAttribute('ContentType');
        if ($node->localName === 'Default' && $extension === 'vml') {
            // ExcelJS объявляет тип VML даже в книгах без VML-частей.
            $node->parentNode->removeChild($node);
        } elseif ($node->localName === 'Default' && isset($defaults[$extension]) && $defaults[$extension] === $type) {
            unset($defaults[$extension]);
        } elseif ($node->localName === 'Override' && isset($overrides[$part]) && $prefix . $overrides[$part] . '+xml' === $type) {
            unset($overrides[$part]);
        } else {
            return false;
        }
    }
    return !isset($overrides['/xl/workbook.xml']) && !isset($overrides['/xl/worksheets/sheet1.xml']);
}
