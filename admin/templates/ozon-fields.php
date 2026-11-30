<?php
$groups = array(
    '' => array('title', 'article', 'price', 'description'),
    'Размеры и вес товара' => array('length', 'width', 'height', 'weight'),
    'Габариты и вес в упаковке' => array('box_length', 'box_width', 'box_height', 'box_weight'),
);
$field_defs = ozon_fields();
foreach ($groups as $legend => $names):
?>
    <fieldset class="ozon-fields">
    <?php if ($legend !== ''): ?><legend><?php echo h($legend); ?></legend><?php endif; ?>
    <?php foreach ($names as $name):
        $field = $field_defs[$name];
        $value = isset($fields[$name]) && is_string($fields[$name]) ? $fields[$name] : '';
    ?>
    <div class="field <?php echo in_array($name, array('title', 'description'), true) ? 'ozon-wide' : ''; ?>">
        <label for="ozon-<?php echo h($name); ?>"><?php echo h($field[0]); ?></label>
        <?php if ($field[1] === 'textarea'): ?>
            <textarea id="ozon-<?php echo h($name); ?>" name="<?php echo h($name); ?>" maxlength="<?php echo (int) $field[2]; ?>" rows="4"><?php echo h($value); ?></textarea>
        <?php else: ?>
            <input id="ozon-<?php echo h($name); ?>" name="<?php echo h($name); ?>" value="<?php echo h($value); ?>"
                 maxlength="<?php echo (int) ($field[2] ?? 11); ?>" <?php echo $field[1] === 'number' ? 'inputmode="decimal"' : ''; ?> <?php echo $name === 'title' ? 'required' : ''; ?>>
        <?php endif; ?>
    </div>
    <?php endforeach; ?>
    </fieldset>
<?php endforeach; ?>
