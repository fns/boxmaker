<?php
// Native local CAD path. Fixed executable/script, JSON stdin only; no shell expansion.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
if($_SERVER['REQUEST_METHOD']!=='POST'){http_response_code(405);echo '{"error":"POST required"}';exit;}
$body=file_get_contents('php://input',false,null,0,12001);if(strlen($body)>12000){http_response_code(413);echo '{"error":"Too large"}';exit;}
$p=json_decode($body,true);if(!is_array($p)){http_response_code(400);echo '{"error":"Invalid JSON"}';exit;}
$allowed=['mode','nx','ny','innerX','innerY','baseH','lidH','heightMode','binZ','binLip','binClearance','wall','floor','corner','chamfer','fit','pinClearance','rockerClearance','strikerClearance','closureLands','landClearance','lockPlay','gridFit','feet','topGrid','insideGrid','ribs','bumper','sealEnabled','sealDiameter','latchStyle','snapEngagement','springType','penSpringOD','penSpringWire','fastener','insertPilot','lowProfile','hinges','latches','divX','divY','dividerClearance','bedX','bedY','bedZ','material','baseColor','lidColor','latchColor','name','labelFront','labelRear','labelLeft','labelRight','labelTop','labelSlot','topText','labelWidth','labelHeight','labelSlotThickness','labelFit','labelTextMode','labelText','labelColor'];
$out=[];foreach($allowed as $key){if(isset($p[$key])&&is_scalar($p[$key]))$out[$key]=$p[$key];}
$node=getenv('BOXMAKER_NODE') ?: '';
if($node===''){foreach(['/opt/homebrew/bin/node','/usr/local/bin/node','/usr/bin/node'] as $candidate){if(is_file($candidate)&&is_executable($candidate)){$node=$candidate;break;}}}
$script=__DIR__.'/render-model.mjs';
if(!is_file($node)||!is_executable($node)){http_response_code(503);echo '{"error":"Native CAD unavailable"}';exit;}
$desc=[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']];
$process=proc_open([$node,$script],$desc,$pipes,__DIR__,null,['bypass_shell'=>true]);if(!is_resource($process)){http_response_code(503);echo '{"error":"Cannot start native CAD"}';exit;}
fwrite($pipes[0],json_encode($out,JSON_THROW_ON_ERROR));fclose($pipes[0]);
stream_set_blocking($pipes[1],false);stream_set_blocking($pipes[2],false);$start=microtime(true);$buf='';$err='';$timed=false;
while(true){
 $buf.=stream_get_contents($pipes[1]);$err.=stream_get_contents($pipes[2]);
 if(strlen($buf)>25000000||strlen($err)>100000||microtime(true)-$start>16){$timed=true;proc_terminate($process);break;}
 $st=proc_get_status($process);if(!$st['running']){ $buf.=stream_get_contents($pipes[1]);break;}
 usleep(10000);
}
fclose($pipes[1]);fclose($pipes[2]);proc_close($process);
if($timed||!is_array(json_decode($buf,true))){http_response_code(503);echo '{"error":"Native CAD failed or timed out"}';exit;}
echo $buf;
