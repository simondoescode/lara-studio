<?php

declare(strict_types=1);

// Community recipes rely on LaraPaper's <x-trmnl::…> components and on $config.
$root = dirname(__DIR__);
require $root . '/vendor/autoload.php';
require $root . '/renderer/blade.php';

use Illuminate\Filesystem\Filesystem;
use Illuminate\View\Compilers\BladeCompiler;

$directory = sys_get_temp_dir() . '/lara-studio-components-' . bin2hex(random_bytes(8));
mkdir($directory . '/cache', 0700, true);
$files = new Filesystem();
try {
    file_put_contents($directory . '/settings.yml', "custom_fields:\n  - keyname: city\n    name: City\n    default: Oslo\n  - keyname: empty\n    name: Empty\n");
    $config = previewPluginConfig($directory . '/settings.yml');
    if ($config !== ['city' => 'Oslo'] || previewPluginConfig($directory . '/missing.yml') !== []) {
        throw new RuntimeException('Custom field defaults did not become $config.');
    }
    file_put_contents($directory . '/broken.yml', "a: [\n");
    if (previewPluginConfig($directory . '/broken.yml') !== []) {
        throw new RuntimeException('Broken settings must not stop the preview.');
    }
    file_put_contents($directory . '/full.blade.php', <<<'BLADE'
        @props(['size' => 'full'])
        <x-trmnl::view size="{{$size}}">
            <x-trmnl::layout><x-trmnl::grid cols="2">
                @foreach($data['items'] as $item)<x-trmnl::item><x-trmnl::meta /><x-trmnl::content><x-trmnl::title size="small">{{ $item }}</x-trmnl::title></x-trmnl::content></x-trmnl::item>@endforeach
            </x-trmnl::grid></x-trmnl::layout>
            <x-trmnl::title-bar :title="$config['city']" instance="Home" />
        </x-trmnl::view>
        BLADE);
    $compiler = new BladeCompiler($files, $directory . '/cache');
    $html = previewBladeFactory($compiler, $files, $directory, $root . '/vendor')
        ->file($directory . '/full.blade.php', ['data' => ['items' => ['One', 'Two']], 'config' => $config, 'size' => 'quadrant'])->render();
    foreach (['view view--quadrant', 'grid grid--cols-2', 'title_bar', 'One', 'Two', 'Oslo', 'Home'] as $expected) {
        if (!str_contains($html, $expected)) {
            throw new RuntimeException("Component output is missing: $expected\n$html");
        }
    }
    foreach (glob($root . '/vendor/bnussbau/laravel-trmnl-blade/resources/views/components/*.blade.php') as $component) {
        $compiler->compile($component);
    }
    echo "OK TRMNL components and config defaults\n";
} finally {
    $files->deleteDirectory($directory);
}
