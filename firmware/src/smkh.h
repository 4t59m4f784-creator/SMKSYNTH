// SPDX-License-Identifier: GPL-3.0-only
// SMK-37 Pro, volatile Host controls. Device is always the boot role.
static unsigned smkh_status,smkh_seen;
static void smkh_clock_block(void){
 unsigned run=ctl_seq_run;
 for(unsigned p=0;p<NTRK;p++)run|=arp[p].was_on&&nheld[p];
 // Amber schedules F8 from nominal BPM. SMK rounds its quarter to 48 frames.
 // Follow its actual phase so two clocks cannot drift apart during long patterns.
 if(!run||ctl_ext_quarter){am_wire=am_left=0;return;}
 unsigned pulse=quarter_len()/24u, ticket=am_wire&~1u;
 if(ctl_seq_run){
  unsigned phase=(!seq_was||ctl_seq_restart)?0u:seq_beat_cnt%pulse;
  am_left=phase?pulse-phase:0u;
 }
 if(am_left<HALF_FRAMES){
  ticket=((fm1_ticks()+am_left*544u)&~3u)|2u;
  am_left+=pulse;
 }
 am_left-=HALF_FRAMES;
 am_wire=ticket|1u;
}
static void smkh_release(void){
 midi_input_active=1;
 for(unsigned t=0;t<NTRK;t++)for(unsigned n=0;n<128;n++){
  if(!(smkh_keys[t][n>>5]&(1u<<(n&31))))continue;
  smkh_track(t,n,0);
  if(!t)note_in(0,n,0);
  else keyboard_event(t,0,n,0,0);
 }
 midi_input_active=0;
 midi_sustain=0;sustain_apply();ctl_bend=0;
}
static void smkh_poll(void){
 unsigned msg=usb_host_message(),up=usb_host_connected();
 if(smkh_seen&&!up){
  midi_back[3]=0;smkh_release();ctl_ext_quarter=clk_n=0;
 }
 if(msg||up!=smkh_seen){
  smkh_seen=up;smkh_status=msg;
  if(page==PG_USBHOST)dirty_page=dirty_hdr=1;
 }
}
#ifdef OBV_HOST
static unsigned smkh_sim_busy;
static int smkh_busy(void){return smkh_sim_busy;}
#else
static int smkh_busy(void){return b1_active || b2_latched || b2_pending || b2_reboot_at ||
 !b1_ready || !flash_ok || usb.ota_req || usb.uboot_req;}
#endif
static void smkh_turn(unsigned k,int e){
 if(!k){
  if(e>0&&!uh.on){
   if(usb.config||usb.detached||smkh_busy()||sx_ready||sx_busy||sx_collect||
      mm_on||ctl_seq_run||rec||notes_down||fm1_in.keys||ctl_sustain||!engine_quiet()){
    smkh_status=99;
   }else usb_host_switch(1);
  }else if(e<0&&uh.on&&uh.want){
   if(uh.run&&uh.out_mps){
    if(host_out&2u)mo_overflow=1;
    if((host_out&1u)&&am_usb.run)uh_stop=1;
    uh_closing=fm1_ms+1u;
   }
   usb_host_switch(0);
  }
 }else if(k==1){
  ignore_clock=e>0;
  if(ignore_clock)ctl_ext_quarter=clk_n=0;
 }else if(k==2){
  ignore_notes=e<0;
  if(uh.run&&ignore_notes)smkh_release();
 }else if(k==3){
  unsigned out=(unsigned)clampi((int)host_out+(e>0?1:-1),0,3);
  unsigned old=host_out;
  host_out=out;
  if(uh.run&&uh.out_mps){
   if((old&2u)&&!(out&2u))mo_overflow=1;
   if((old&1u)&&!(out&1u)){if(am_usb.run)uh_stop=1;am_usb=(am_reader){0};am_wire=am_left=am_trs_cmd=0;}
  }
 }
 dirty_hdr=dirty_page=1;
}
static void smkh_draw(void){
 const char *outs[]={"OFF","CLOCK","NOTES","ALL"};
 const char *values[]={usb_host_active()?"HOST":"DEVICE",ignore_clock?"IGNORE":"ACCEPT",ignore_notes?"OFF":"ON",outs[host_out]};
 const char *labels[]={"K1 USB","K2 CLOCK IN","K3 NOTES IN","K4 HOST OUT"};
 const char *hint=smkh_status==99?"STOP / UNPLUG PC":!uh.on?"HOST NEEDS POWER":
  smkh_status==UH_MSG_LOW?"LOW SPEED":smkh_status==UH_MSG_NOMIDI?"NO MIDI":
  smkh_status==UH_MSG_TXOFF?"TX ERROR":uh.run?(uh.out_mps?"MIDI READY":"MIDI IN ONLY"):"WAIT FOR MIDI";
 for(unsigned y=0;y<240;y+=120){
  mui_begin(y);zm_head("USB HOST","GLOBE",'G');
  mui_border(117,5,56,22,C_AMBER);
  zm_center(145,8,"BETA",16,C_AMBER);
  for(unsigned i=0;i<4;i++){
   int x=4+(int)(i%2)*120,top=54+(int)(i/2)*76;
   mui_border(x,top,112,74,C_RULE);zm_text(x+7,top+7,labels[i],16,C_AMBER);
   zm_value(x+4,top+30,values[i],104,C_CREAM);
  }
  zm_center(120,222,hint,16,C_DIMT);mui_end(y);
 }
}
