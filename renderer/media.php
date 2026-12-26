<?php

declare(strict_types=1);

require_once __DIR__ . '/draft.php';

const PREVIEW_IMAGES = [
    'icon' => ['limit' => 100000, 'extensions' => ['svg', 'png', 'webp', 'jpg']],
    'thumbnail' => ['limit' => 500000, 'extensions' => ['png', 'webp', 'jpg']],
];
const PREVIEW_IMAGE_TYPES = ['svg' => 'image/svg+xml', 'png' => 'image/png', 'webp' => 'image/webp', 'jpg' => 'image/jpeg'];

/** The path of a plugin’s icon or thumbnail, or null when it has none that can be shown. */
function previewImagePath(string $directory, string $kind): ?string
{
    foreach (PREVIEW_IMAGES[$kind]['extensions'] as $extension) {
        $path = $directory . '/' . $kind . '.' . $extension;
        if (is_file($path) && realpath($path) === $path && filesize($path) <= PREVIEW_IMAGES[$kind]['limit']) {
            return $path;
        }
    }
    return null;
}

function previewImageType(string $path): string
{
    return PREVIEW_IMAGE_TYPES[pathinfo($path, PATHINFO_EXTENSION)];
}

/** Icons are small and shown beside every plugin, so they travel with the plugin list. */
function previewIconData(string $directory): ?string
{
    $path = previewImagePath($directory, 'icon');
    $content = $path === null ? false : @file_get_contents($path);
    return $content === false ? null : 'data:' . previewImageType($path) . ';base64,' . base64_encode($content);
}

function sendPreviewImage(?string $directory, mixed $kind): never
{
    $path = $directory !== null && is_string($kind) && isset(PREVIEW_IMAGES[$kind]) ? previewImagePath($directory, $kind) : null;
    if ($path === null) {
        draftError('This plugin has no such image.', 404);
    }
    header('Content-Type: ' . previewImageType($path));
    header('Content-Security-Policy: sandbox; default-src \'none\'; style-src \'unsafe-inline\'; img-src data:');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    readfile($path);
    exit;
}

/** Choose the extension from the content, not from what the file was called. */
function previewImageExtension(string $content): ?string
{
    $type = @getimagesizefromstring($content)[2] ?? null;
    $extension = [IMAGETYPE_PNG => 'png', IMAGETYPE_JPEG => 'jpg', IMAGETYPE_WEBP => 'webp'][$type ?? -1] ?? null;
    if ($extension !== null) {
        return $extension;
    }
    $unsafe = '/<script|<foreignObject|<!ENTITY|\son\w+\s*=|(?:href|src)\s*=\s*["\']?\s*(?!["\'#\s]|data:image\/)/i';
    return preg_match('/<svg[\s>]/i', $content) === 1 && preg_match($unsafe, $content) === 0 ? 'svg' : null;
}

function replacePluginFile(string $path, string $content): bool
{
    $directory = dirname($path);
    $temporary = @tempnam($directory, '.larapaper-');
    $owner = fileowner($directory);
    $group = filegroup($directory);
    $written = $temporary !== false && dirname($temporary) === $directory && $owner !== false && $group !== false
        && @file_put_contents($temporary, $content) === strlen($content)
        && (fileowner($temporary) !== 0 || setPluginOwnership($temporary, $owner, $group))
        && @chmod($temporary, 0644) && @rename($temporary, $path);
    if (!$written && is_string($temporary)) {
        @unlink($temporary);
    }
    return $written;
}

/** Returns the extension and content of an uploaded image, or stops the request. */
function checkPluginImage(string $kind, mixed $encoded): array
{
    ['limit' => $limit, 'extensions' => $extensions] = PREVIEW_IMAGES[$kind];
    $content = is_string($encoded) ? base64_decode($encoded, true) : false;
    $extension = $content === false || strlen($content) > $limit ? null : previewImageExtension($content);
    if ($extension === null || !in_array($extension, $extensions, true)) {
        draftError($kind === 'icon'
            ? 'Choose an SVG, PNG, WebP or JPEG icon under 100 KB. An SVG cannot contain scripts or outside links.'
            : 'Choose a PNG, WebP or JPEG thumbnail under 500 KB.', 422);
    }
    return [$extension, $content];
}

/** Sets or removes a plugin’s icon and thumbnail and, with a matching revision, its settings.yml. */
function savePluginDetails(string $directory, array $request): void
{
    if (!is_writable($directory)) {
        draftError('This plugin folder is read-only.', 403);
    }
    // Check everything before changing anything.
    $images = [];
    foreach (array_keys(PREVIEW_IMAGES) as $kind) {
        if (!array_key_exists($kind, $request)) {
            continue;
        }
        if ($request[$kind] === null) {
            $images[$kind] = null;
            continue;
        }
        $images[$kind] = checkPluginImage($kind, $request[$kind]);
    }
    $settings = $request['settings'] ?? null;
    $path = $directory . '/settings.yml';
    if ($settings !== null) {
        if (!is_string($settings['content'] ?? null)) {
            draftError('Send the settings as text.', 400);
        }
        $current = is_file($path) && realpath($path) === $path ? @file_get_contents($path) : null;
        if (($current === null && (file_exists($path) || is_link($path))) || $current === false
            || ($settings['revision'] ?? null) !== ($current === null ? null : hash('sha256', $current))) {
            draftError('settings.yml changed since you opened this. Close the dialog and try again.', 409);
        }
    }

    if ($settings !== null && !replacePluginFile($path, $settings['content'])) {
        draftError('Could not save settings.yml.', 500);
    }
    foreach ($images as $kind => $image) {
        if ($image !== null && !replacePluginFile($directory . '/' . $kind . '.' . $image[0], $image[1])) {
            draftError('Could not save the ' . $kind . '.', 500);
        }
        foreach (PREVIEW_IMAGES[$kind]['extensions'] as $extension) {
            $old = $directory . '/' . $kind . '.' . $extension;
            if ($extension !== ($image[0] ?? null) && (is_file($old) || is_link($old)) && !@unlink($old)) {
                draftError('Could not remove the previous ' . $kind . '.', 500);
            }
        }
    }
}
