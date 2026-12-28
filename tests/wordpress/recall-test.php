<?php
// Pure PHP unit checks; not a live WordPress/database or browser test.
define('ABSPATH',__DIR__.'/');
function register_activation_hook(...$args){}
function add_action(...$args){}
require __DIR__.'/../../integrations/wordpress/bytefables-recall/bytefables-recall.php';
function check($condition,$message){if(!$condition)throw new RuntimeException($message);}
function rejects($record,$form){try{ByteFables_Recall::validate_record($record,$form); }catch(InvalidArgumentException $e){return;}throw new RuntimeException('Malformed record accepted');}
$forms=ByteFables_Recall::forms();$bank=ByteFables_Recall::bank();
check(count($forms)===24&&count($bank)===3,'Bank size');
check(count(array_unique(array_column($forms,'slot')))===24,'Slot uniqueness');
foreach($forms as $form=>$plan){
    check(count(array_unique(array_column($plan['items'],'id')))===8,'Item uniqueness');
    check(array_count_values(array_column($plan['items'],'codec'))===['compact23'=>4,'control24'=>4]||array_count_values(array_column($plan['items'],'codec'))===['control24'=>4,'compact23'=>4],'Allocation balance');
    foreach($plan['items'] as $p)check(count(ByteFables_Recall::words($bank[$plan['cohort']][$p['story']][$p['codec']==='compact23'?0:1]))===($p['codec']==='compact23'?23:24),'Word length');
}
$form='C01-F01';$plan=$forms[$form];
$r=['schema'=>'BFL-compact23-recall/1','slot'=>$plan['slot'],'studyEndedAt'=>'2026-01-01T12:00:00.000Z','recallStartedAt'=>'2026-01-02T12:00:00.000Z','recallEndedAt'=>'2026-01-02T12:05:00.000Z','followedProtocol'=>true,'items'=>[]];
foreach($plan['items'] as $i=>$p)$r['items'][]=['id'=>$p['id'],'position'=>$p['position'],'response'=>$i===0?null:($i===1?'':$bank[0][$p['story']][$p['codec']==='compact23'?0:1]),'ratings'=>['coherence'=>0,'familiarity'=>null,'vividness'=>4]];
check(ByteFables_Recall::validate_record($r,$form)===$r,'Exact preservation');
$s=ByteFables_Recall::stats([$r]);
check($s['eligible']===1&&$s['paired']===1,'Eligibility and pairing');
check($s['compact23']['observed']===3&&$s['compact23']['exact']===3,'Skipped item');
check($s['control24']['observed']===4&&$s['control24']['blank']===1&&$s['control24']['exact']===3,'Blank attempt');
check(abs($s['control24']['word_error_sum']-1.0)<1e-10,'Word error');
$late=$r;$late['recallStartedAt']='2026-01-02T19:00:00.000Z';$late['recallEndedAt']='2026-01-02T19:05:00.000Z';
check(ByteFables_Recall::stats([ByteFables_Recall::validate_record($late,$form)])['eligible']===0,'Late record retained but ineligible');
$bad=$r;$bad['schema']='BFL-compact23-recall-demo/1';rejects($bad,$form);
$bad=$r;$bad['items'][0]['id']='wrong';rejects($bad,$form);
$bad=$r;$bad['items'][0]['ratings']['coherence']=5;rejects($bad,$form);
$bad=$r;$bad['items'][0]['response']=str_repeat('x',4097);rejects($bad,$form);
$bad=$r;$bad['studyEndedAt']='2026-02-30T12:00:00.000Z';rejects($bad,$form);
$bad=$r;$bad['unexpected']='value';rejects($bad,$form);
rejects($r,'C01-F02');
echo "ByteFables Recall PHP validation and descriptive statistics passed.\n";
