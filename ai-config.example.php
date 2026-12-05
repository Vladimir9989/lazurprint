<?php
// Шаблон секретов ИИ сайта (routerai.ru). Реальный файл называется ai-config.php (в .gitignore, в git не попадает)
// и лежит на хостинге НА УРОВЕНЬ ВЫШЕ папки сайта: /home/c112136/lazurprint.ru/ai-config.php (из интернета недоступен).
// Правится вручную через файловый менеджер, не через `npm run deploy`. Права желательно 0600.
return array(
    // Чат сайта (ai-chat.php)
    'api_key' => '',                              // ключ routerai для чата
    'model'   => 'anthropic/claude-haiku-5.5',

    // «Редактор журнала» — помощник анкеты именного журнала (magazine-ai.php). Отдельный ключ routerai «Журнал»
    'magazine_api_key' => '',
    // 'magazine_model' => 'anthropic/claude-haiku-5.5',   // по умолчанию и так Haiku 5.5
);
