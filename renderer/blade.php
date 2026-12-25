<?php

declare(strict_types=1);

use Illuminate\Container\Container;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Contracts\View\Factory as FactoryContract;
use Illuminate\Events\Dispatcher;
use Illuminate\Filesystem\Filesystem;
use Illuminate\View\Compilers\BladeCompiler;
use Illuminate\View\Engines\CompilerEngine;
use Illuminate\View\Engines\EngineResolver;
use Illuminate\View\Factory;
use Illuminate\View\FileViewFinder;
use Symfony\Component\Yaml\Yaml;

// The TRMNL components call two Laravel helpers that live in the full framework.
if (!function_exists('app')) {
    function app(?string $abstract = null): mixed
    {
        return Container::getInstance()->make($abstract ?? Application::class);
    }
}
if (!function_exists('config')) {
    function config(?string $key = null, mixed $default = null): mixed
    {
        return data_get(['app' => ['name' => 'LaraPaper']], $key, $default);
    }
}

/** A Blade factory with the <x-trmnl::…> components that LaraPaper provides. */
function previewBladeFactory(BladeCompiler $compiler, Filesystem $files, string $views, string $vendor): Factory
{
    $engines = new EngineResolver();
    $engines->register('blade', fn () => new CompilerEngine($compiler, $files));
    $factory = new Factory($engines, new FileViewFinder($files, [$views]), new Dispatcher());
    $factory->addNamespace('trmnl', $vendor . '/bnussbau/laravel-trmnl-blade/resources/views');

    // Component tags look up the factory and the application namespace in the container.
    $container = new Container();
    $container->instance(FactoryContract::class, $factory);
    $container->instance('view', $factory);
    $container->instance('blade.compiler', $compiler);
    $container->instance(Application::class, new class {
        public function getNamespace(): string
        {
            return 'App\\';
        }

        public function getLocale(): string
        {
            return 'en';
        }
    });
    Container::setInstance($container);
    $factory->setContainer($container);
    return $factory;
}

/** LaraPaper fills $config from the custom field defaults when a recipe is imported. */
function previewPluginConfig(string $settingsPath): array
{
    if (!is_file($settingsPath)) {
        return [];
    }
    try {
        $settings = Yaml::parse((string) file_get_contents($settingsPath));
    } catch (Throwable) {
        return []; // Validation reports YAML errors; they should not hide the preview.
    }
    if (!is_array($settings)) {
        return [];
    }
    $fields = array_is_list($settings) ? $settings : ($settings['custom_fields'] ?? []);
    $config = [];
    foreach (is_array($fields) ? $fields : [] as $field) {
        if (is_array($field) && is_string($field['keyname'] ?? null) && array_key_exists('default', $field)) {
            $config[$field['keyname']] = $field['default'];
        }
    }
    return $config;
}
