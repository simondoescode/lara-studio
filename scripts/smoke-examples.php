<?php
declare(strict_types=1);
$source = dirname(__DIR__);
// The preview reads the plugins folder next to it, so render the test plugins from a temporary copy.
$root = sys_get_temp_dir().'/lara-studio-smoke-'.getmypid();
mkdir($root);
register_shutdown_function(fn () => exec('rm -rf '.escapeshellarg($root)));
foreach (['preview'=>'preview','renderer'=>'renderer','tests/plugins'=>'plugins'] as $from=>$to) {
    exec('cp -R '.escapeshellarg($source.'/'.$from).' '.escapeshellarg($root.'/'.$to), $copied, $failed);
    if ($failed) throw new RuntimeException("Could not copy $from.");
}
symlink($source.'/vendor', $root.'/vendor');
foreach (['daily-brief'=>['busy','empty'],'energy-dashboard'=>['normal','some-missing']] as $plugin=>$states) {
    foreach ($states as $state) {
        foreach (['full','half_vertical','half_horizontal','quadrant'] as $layout) {
            $query = http_build_query(['screen'=>'1','sample'=>$plugin.'/'.$state,'size'=>$layout]);
            $program = 'parse_str($argv[1], $_GET); $_SERVER["REQUEST_URI"]="/?".$argv[1]; $_SERVER["HTTP_ACCEPT"]="application/json, text/html"; require $argv[2];';
            $process = proc_open([PHP_BINARY,'-r',$program,$query,$root.'/preview/index.php'],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes);
            if (!is_resource($process)) throw new RuntimeException('Cannot start preview smoke test.');
            fclose($pipes[0]); $output=stream_get_contents($pipes[1]); fclose($pipes[1]); $errors=stream_get_contents($pipes[2]); fclose($pipes[2]);
            $exit=proc_close($process);
            if ($exit!==0 || !str_contains($output,'<!doctype html>') || !str_contains($output,$plugin==='daily-brief'?'Daily brief':'Energy overview') || trim($errors)!=='') {
                throw new RuntimeException("Example failed: $query\n$errors\n".substr($output,0,500));
            }
            echo "OK $plugin/$state $layout\n";
        }
    }
}
