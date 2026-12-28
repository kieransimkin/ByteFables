<?php
/**
 * Plugin Name: ByteFables Recall
 * Description: Private, invite-only collection for the frozen ByteFables recall experiment.
 * Version: 0.1.0
 * Requires at least: 6.4
 * Requires PHP: 8.0
 * License: MIT
 */
defined('ABSPATH') || exit;

final class ByteFables_Recall {
    const OPT='bytefables_recall_config_v1';
    const NS='bytefables/v1';
    const MAX_BODY=100000;
    const CRITERIA=['coherence','familiarity','vividness'];
    static function table(){global $wpdb;return $wpdb->prefix.'bytefables_recall';}
    static function config(){return wp_parse_args(get_option(self::OPT,[]),['enabled'=>false,'notice'=>'']);}
    static function notice_version($cfg){return hash('sha256',(string)$cfg['notice']);}
    static function activate(){
        global $wpdb;
        require_once ABSPATH.'wp-admin/includes/upgrade.php';
        $t=self::table();$charset=$wpdb->get_charset_collate();
        dbDelta("CREATE TABLE $t (
            slot varchar(22) NOT NULL,
            form varchar(8) NOT NULL,
            token_hash char(64) DEFAULT NULL,
            status varchar(12) NOT NULL DEFAULT 'pending',
            created_at datetime NOT NULL,
            submitted_at datetime DEFAULT NULL,
            record_json longtext DEFAULT NULL,
            record_hash char(64) DEFAULT NULL,
            notice_hash char(64) DEFAULT NULL,
            notice_text longtext DEFAULT NULL,
            PRIMARY KEY  (slot),
            UNIQUE KEY form (form),
            UNIQUE KEY token_hash (token_hash)
        ) $charset;");
        add_option(self::OPT,['enabled'=>false,'notice'=>''],'',false);
    }
    static function forms(){
        $out=[];
        for($c=0;$c<3;$c++)for($f=0;$f<8;$f++){
            $form=sprintf('C%02d-F%02d',$c+1,$f+1);
            $slot='p-'.substr(hash('sha256','BFL-compact23-recall-expanded-slot/1:'.$c.':'.intdiv($f,2).':'.($f%2)),0,20);
            $items=[];
            for($p=0;$p<8;$p++)$items[]=['id'=>substr(hash('sha256','BFL-compact23-recall-expanded-item/1:'.$slot.':'.($p+1)),0,24),'position'=>$p+1,'codec'=>(($f%2)^($p%2))===0?'compact23':'control24','story'=>(intdiv($f,2)*2+$p)%8];
            $out[$form]=['slot'=>$slot,'cohort'=>$c,'items'=>$items];
        }
        return $out;
    }
    static function fields($a,$keys){if(!is_array($a))return false;$actual=array_keys($a);sort($actual);sort($keys);return $actual===$keys;}
    static function timestamp($s){
        if(!is_string($s)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/D',$s))return null;
        $d=DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s.v\Z',$s,new DateTimeZone('UTC'));
        return $d&&$d->format('Y-m-d\TH:i:s.v\Z')===$s?(float)$d->format('U.u'):null;
    }
    static function validate_record($r,$form,$now=null){
        $plan=self::forms()[$form]??null;
        if(!$plan||!self::fields($r,['schema','slot','studyEndedAt','recallStartedAt','recallEndedAt','followedProtocol','items'])||$r['schema']!=='BFL-compact23-recall/1'||$r['slot']!==$plan['slot']||!is_bool($r['followedProtocol']))throw new InvalidArgumentException('Invalid record or invitation form.');
        $a=self::timestamp($r['studyEndedAt']);$b=self::timestamp($r['recallStartedAt']);$c=self::timestamp($r['recallEndedAt']);
        if($a===null||$b===null||$c===null||$a>$b||$b>$c||$c>($now??microtime(true))+300)throw new InvalidArgumentException('Invalid or future timestamps.');
        if(!is_array($r['items'])||array_keys($r['items'])!==range(0,7))throw new InvalidArgumentException('Eight ordered items required.');
        $items=[];
        foreach($plan['items'] as $i=>$e){
            $item=$r['items'][$i];
            if(!self::fields($item,['id','position','response','ratings'])||$item['id']!==$e['id']||$item['position']!==$e['position']||!self::fields($item['ratings'],self::CRITERIA))throw new InvalidArgumentException('Invalid item or ratings.');
            $s=$item['response'];
            if($s!==null){
                if(!is_string($s)||strlen($s)>16384||preg_match('//u',$s)!==1)throw new InvalidArgumentException('Invalid response text.');
                if(preg_match_all('/./us',$s)+preg_match_all('/[\x{10000}-\x{10FFFF}]/u',$s)>4096)throw new InvalidArgumentException('Response too long.');
            }
            $ratings=[];
            foreach(self::CRITERIA as $k){$v=$item['ratings'][$k];if($v!==null&&(!is_int($v)||$v<0||$v>4))throw new InvalidArgumentException('Invalid rating.');$ratings[$k]=$v;}
            $items[]=['id'=>$e['id'],'position'=>$e['position'],'response'=>$s,'ratings'=>$ratings];
        }
        return ['schema'=>'BFL-compact23-recall/1','slot'=>$plan['slot'],'studyEndedAt'=>$r['studyEndedAt'],'recallStartedAt'=>$r['recallStartedAt'],'recallEndedAt'=>$r['recallEndedAt'],'followedProtocol'=>$r['followedProtocol'],'items'=>$items];
    }
    static function routes(){register_rest_route(self::NS,'/recall/submit',['methods'=>'POST','permission_callback'=>'__return_true','callback'=>[self::class,'submit']]);}
    static function error($code,$message,$status){return new WP_Error($code,$message,['status'=>$status]);}
    static function submit($req){
        global $wpdb;$cfg=self::config();
        if(!$cfg['enabled']||trim($cfg['notice'])==='')return self::error('closed','Collection is disabled.',503);
        if(!is_ssl())return self::error('https_required','HTTPS required.',403);
        if(strlen($req->get_body())>self::MAX_BODY)return self::error('too_large','Request too large.',413);
        if(!$req->is_json_content_type())return self::error('json_required','JSON required.',415);
        $data=$req->get_json_params();
        if(!self::fields($data,['token','noticeVersion','record'])||!is_string($data['token'])||!preg_match('/^[a-f0-9]{64}$/D',$data['token']))return self::error('invalid','Invalid submission.',400);
        $t=self::table();$token=hash('sha256',$data['token']);
        $row=$wpdb->get_row($wpdb->prepare("SELECT slot,form,status,record_hash FROM $t WHERE token_hash=%s",$token),ARRAY_A);
        if(!$row||$row['status']==='withdrawn')return self::error('invitation','Invalid or revoked invitation.',403);
        try{$record=self::validate_record($data['record'],$row['form']);$json=json_encode($record,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);}
        catch(InvalidArgumentException|JsonException $e){return self::error('record_invalid',$e->getMessage(),400);}
        $hash=hash('sha256',$json);
        if($row['status']==='submitted')return self::receipt($row,$hash);
        $notice_hash=self::notice_version($cfg);
        if(!is_string($data['noticeVersion'])||!hash_equals($notice_hash,$data['noticeVersion']))return self::error('notice_changed','Study notice changed. Contact the researcher and retain your JSON backup.',409);
        // Atomic conditional write prevents parallel submissions overwriting a record.
        $changed=$wpdb->query($wpdb->prepare("UPDATE $t SET status='submitted',submitted_at=%s,record_json=%s,record_hash=%s,notice_hash=%s,notice_text=%s WHERE slot=%s AND token_hash=%s AND status='pending'",gmdate('Y-m-d H:i:s'),$json,$hash,$notice_hash,$cfg['notice'],$row['slot'],$token));
        if($changed===false)return self::error('storage','Unable to save. Keep your local JSON and retry.',503);
        return self::receipt($wpdb->get_row($wpdb->prepare("SELECT slot,status,record_hash FROM $t WHERE slot=%s AND token_hash=%s",$row['slot'],$token),ARRAY_A),$hash);
    }
    static function receipt($row,$hash){
        if(!$row||$row['status']!=='submitted'||!is_string($row['record_hash'])||!hash_equals($row['record_hash'],$hash))return self::error('conflict','Invitation already used or revoked.',409);
        $r=new WP_REST_Response(['accepted'=>true,'receipt'=>$hash],200);$r->header('Cache-Control','no-store');return $r;
    }
    static function page(){
        if(!isset($_GET['bytefables_recall']))return;
        if(($_SERVER['REQUEST_METHOD']??'')!=='GET'){status_header(405);exit;}
        $cfg=self::config();
        if(!is_ssl()||!$cfg['enabled']||trim($cfg['notice'])===''){status_header(503);nocache_headers();echo 'ByteFables collection is not available.';exit;}
        $html=file_get_contents(__DIR__.'/recall-lab.html');
        if($html===false||substr_count($html,'/*BFL_HOST_CONFIG*/null')!==1){status_header(500);exit;}
        $cfgjs=['study'=>'compact23-v1','endpoint'=>rest_url(self::NS.'/recall/submit'),'notice'=>$cfg['notice'],'noticeVersion'=>self::notice_version($cfg)];
        $html=str_replace('/*BFL_HOST_CONFIG*/null',wp_json_encode($cfgjs,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT),$html);
        $html=str_replace("connect-src 'none'","connect-src 'self'",$html);
        nocache_headers();header('Content-Type: text/html; charset=UTF-8');header('Referrer-Policy: no-referrer');header('X-Content-Type-Options: nosniff');header('X-Frame-Options: DENY');header('X-Robots-Tag: noindex, nofollow');
        echo $html;exit;
    }
    static function menu(){add_management_page('ByteFables Recall','ByteFables Recall','manage_options','bytefables-recall',[self::class,'admin']);}
    static function guard($action){if(!current_user_can('manage_options'))wp_die('Forbidden','',['response'=>403]);check_admin_referer('bytefables_recall_'.$action);}
    static function back(){wp_safe_redirect(admin_url('tools.php?page=bytefables-recall'));exit;}
    static function settings(){
        self::guard('settings');
        $notice=sanitize_textarea_field(wp_unslash($_POST['notice']??''));
        $enabled=isset($_POST['enabled'])&&$_POST['enabled']==='1';
        if($enabled&&(!is_ssl()||trim($notice)===''||empty($_POST['approved'])))wp_die('HTTPS, completed participant notice and governance confirmation required.');
        update_option(self::OPT,['enabled'=>$enabled,'notice'=>$notice],false);self::back();
    }
    static function invite(){
        self::guard('invite');global $wpdb;
        if(!self::config()['enabled']||!is_ssl())wp_die('Enable collection over HTTPS first.');
        $form=sanitize_text_field(wp_unslash($_POST['form']??''));$plan=self::forms()[$form]??null;
        if(!$plan)wp_die('Unknown form.');
        $t=self::table();$token=bin2hex(random_bytes(32));$hash=hash('sha256',$token);
        $result=$wpdb->query($wpdb->prepare("INSERT INTO $t (slot,form,token_hash,status,created_at) VALUES (%s,%s,%s,'pending',%s) ON DUPLICATE KEY UPDATE token_hash=IF(status='pending',VALUES(token_hash),token_hash)",$plan['slot'],$form,$hash,gmdate('Y-m-d H:i:s')));
        $stored=$wpdb->get_var($wpdb->prepare("SELECT token_hash FROM $t WHERE slot=%s AND status='pending'",$plan['slot']));
        if($result===false||!is_string($stored)||!hash_equals($stored,$hash))wp_die('Form already submitted or withdrawn; no invitation issued.');
        $url=add_query_arg('bytefables_recall','1',home_url('/')).'#form='.rawurlencode($form).'&token='.$token;
        nocache_headers();header('Referrer-Policy: no-referrer');
        wp_die('<p>Copy this confidential link now. Rotating the invitation revokes the previous one.</p><textarea readonly rows="4" style="width:100%">'.esc_textarea($url).'</textarea><p><a href="'.esc_url(admin_url('tools.php?page=bytefables-recall')).'">Back</a></p>','Invitation created',['response'=>200]);
    }
    static function withdraw(){
        self::guard('withdraw');global $wpdb;
        $form=sanitize_text_field(wp_unslash($_POST['form']??''));$plan=self::forms()[$form]??null;
        if(!$plan)wp_die('Unknown form.');$t=self::table();
        $ok=$wpdb->query($wpdb->prepare("UPDATE $t SET status='withdrawn',token_hash=NULL,record_json=NULL,record_hash=NULL,submitted_at=NULL,notice_hash=NULL,notice_text=NULL WHERE slot=%s",$plan['slot']));
        if($ok===false)wp_die('Withdrawal failed.');self::back();
    }
    static function records(){
        global $wpdb;$t=self::table();
        $rows=$wpdb->get_results("SELECT form,record_json FROM $t WHERE status='submitted' ORDER BY form",ARRAY_A);
        if(!is_array($rows)||$wpdb->last_error)throw new RuntimeException('Unable to read records.');
        $records=[];foreach($rows as $row)$records[]=self::validate_record(json_decode($row['record_json'],true,32,JSON_THROW_ON_ERROR),$row['form']);
        return $records;
    }
    static function export(){
        self::guard('export');
        try{$records=self::records();}catch(Throwable $e){wp_die('Export failed; check storage integrity.');}
        nocache_headers();header('Content-Type: application/json; charset=UTF-8');header('Content-Disposition: attachment; filename="bytefables-recall-records.json"');header('X-Content-Type-Options: nosniff');
        echo json_encode($records,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR);exit;
    }
    static function bank(){
        $html=file_get_contents(__DIR__.'/recall-lab.html');
        if($html===false||!preg_match('/^const BANK=(.+);$/m',$html,$m))throw new RuntimeException('Missing frozen phrase bank.');
        return json_decode($m[1],true,32,JSON_THROW_ON_ERROR);
    }
    static function words($s){preg_match_all('/[a-z]+/',strtolower($s),$m);return $m[0];}
    static function distance($a,$b){
        $row=range(0,count($b));foreach($a as $i=>$w){$next=[$i+1];foreach($b as $j=>$v)$next[]=min($row[$j+1]+1,$next[$j]+1,$row[$j]+($w!==$v?1:0));$row=$next;}return $row[count($b)];
    }
    static function stats($records){
        $bank=self::bank();$plans=[];foreach(self::forms() as $p)$plans[$p['slot']]=$p;
        $empty=['assigned'=>96,'observed'=>0,'blank'=>0,'exact'=>0,'word_error_sum'=>0.0,'ratings'=>array_fill_keys(self::CRITERIA,['sum'=>0,'n'=>0])];
        $r=['submitted'=>count($records),'eligible'=>0,'paired'=>0,'compact23'=>$empty,'control24'=>$empty];
        foreach($records as $record){
            $delay=(self::timestamp($record['recallStartedAt'])-self::timestamp($record['studyEndedAt']))/3600;
            if(!$record['followedProtocol']||$delay<22||$delay>26)continue;
            $r['eligible']++;$plan=$plans[$record['slot']];$seen=[];
            foreach($record['items'] as $i=>$item){
                $p=$plan['items'][$i];$k=$p['codec'];
                foreach(self::CRITERIA as $criterion)if($item['ratings'][$criterion]!==null){$r[$k]['ratings'][$criterion]['sum']+=$item['ratings'][$criterion];$r[$k]['ratings'][$criterion]['n']++;}
                if($item['response']===null)continue;
                $seen[$k]=true;$expected=self::words($bank[$plan['cohort']][$p['story']][$k==='compact23'?0:1]);
                $d=self::distance($expected,self::words($item['response']));
                $r[$k]['observed']++;$r[$k]['blank']+=($item['response']===''?1:0);$r[$k]['exact']+=($d===0?1:0);$r[$k]['word_error_sum']+=$d/count($expected);
            }
            if(count($seen)===2)$r['paired']++;
        }
        return $r;
    }
    static function action_form($action,$form,$label){
        echo '<form style="display:inline-block;margin-right:8px" method="post" action="'.esc_url(admin_url('admin-post.php')).'"><input type="hidden" name="action" value="bytefables_recall_'.esc_attr($action).'"><input type="hidden" name="form" value="'.esc_attr($form).'">';
        wp_nonce_field('bytefables_recall_'.$action);
        echo '<button type="submit" class="button"'.($action==='withdraw'?' onclick="return confirm(\'Erase this response and revoke its invitation?\')"':'').'>'.esc_html($label).'</button></form>';
    }
    static function admin(){
        if(!current_user_can('manage_options'))return;
        global $wpdb;$cfg=self::config();$t=self::table();$rows=$wpdb->get_results("SELECT form,status FROM $t",OBJECT_K);
        echo '<div class="wrap"><h1>ByteFables Recall</h1><p>Private 24-form pilot. No research approval or proctoring is provided by this software.</p><form method="post" action="'.esc_url(admin_url('admin-post.php')).'"><input type="hidden" name="action" value="bytefables_recall_settings">';
        wp_nonce_field('bytefables_recall_settings');
        echo '<h2>Collection settings</h2><p><label><input type="checkbox" name="enabled" value="1" '.checked($cfg['enabled'],true,false).'> Enable collection</label></p><label for="bfl-notice">Approved participant information and privacy notice (plain text)</label><textarea id="bfl-notice" name="notice" rows="8" class="large-text">'.esc_textarea($cfg['notice']).'</textarea><p><label><input type="checkbox" name="approved" value="1"> I confirm the study owner has approved the information, consent and data handling arrangements.</label></p>';
        submit_button('Save settings');echo '</form>';
        try{
            $s=self::stats(self::records());
            echo '<h2>Descriptive results</h2><p>'.esc_html($s['submitted']).' / 24 submitted; '.esc_html($s['eligible']).' eligible; '.esc_html($s['paired']).' eligible available pairs.</p><table class="widefat striped"><thead><tr><th>Codec</th><th>Assigned</th><th>Eligible observed</th><th>Missing</th><th>Blank</th><th>Exact words</th><th>Word error rate</th><th>Coherence</th><th>Familiarity</th><th>Vividness</th></tr></thead><tbody>';
            foreach(['compact23','control24'] as $k){
                $v=$s[$k];$n=$v['observed'];
                $cells=[$k,96,$n,96-$n,$v['blank'],$n?sprintf('%.1f%%',100*$v['exact']/$n):'—',$n?sprintf('%.1f%%',100*$v['word_error_sum']/$n):'—'];
                foreach(self::CRITERIA as $c){$a=$v['ratings'][$c];$cells[]=$a['n']?sprintf('%.2f',$a['sum']/$a['n']):'—';}
                echo '<tr>';foreach($cells as $cell)echo '<td>'.esc_html($cell).'</td>';echo '</tr>';
            }
            echo '</tbody></table><p>Descriptive word metrics only. Use the frozen scorer for byte recovery and inference.</p>';
        }catch(Throwable $e){echo '<p>Could not read statistics; check database and package integrity.</p>';}
        echo '<form method="post" action="'.esc_url(admin_url('admin-post.php')).'"><input type="hidden" name="action" value="bytefables_recall_export">';
        wp_nonce_field('bytefables_recall_export');submit_button('Download private response records (JSON array)','secondary');echo '</form>';
        echo '<h2>Invitations and withdrawal</h2><p>One record per form. Rotating revokes the old pending token. Withdrawal erases the database response and retires the slot; exports and backups require separate handling.</p><table class="widefat striped"><thead><tr><th>Form</th><th>Status</th><th>Action</th></tr></thead><tbody>';
        foreach(self::forms() as $form=>$p){
            $status=$rows[$form]->status??'unissued';echo '<tr><td>'.esc_html($form).'</td><td>'.esc_html($status).'</td><td>';
            if(in_array($status,['unissued','pending'],true)&&$cfg['enabled'])self::action_form('invite',$form,$status==='pending'?'Rotate invitation':'Issue invitation');
            if(in_array($status,['pending','submitted'],true))self::action_form('withdraw',$form,'Withdraw and erase');
            echo '</td></tr>';
        }
        echo '</tbody></table></div>';
    }
}
register_activation_hook(__FILE__,[ByteFables_Recall::class,'activate']);
add_action('rest_api_init',[ByteFables_Recall::class,'routes']);
add_action('template_redirect',[ByteFables_Recall::class,'page'],0);
add_action('admin_menu',[ByteFables_Recall::class,'menu']);
foreach(['settings','invite','withdraw','export'] as $action)add_action('admin_post_bytefables_recall_'.$action,[ByteFables_Recall::class,$action]);
