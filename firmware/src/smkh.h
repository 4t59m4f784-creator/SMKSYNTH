// SPDX-License-Identifier: GPL-3.0-only
// SMK-37 Pro, volatile Host controls. Device is always the boot role.
enum { SMKH_CONFIRM=96, SMKH_PC, SMKH_BUSY };
static unsigned smkh_status,smkh_seen,smkh_asked;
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
 !b1_ready || !flash_ok;}
#endif
static int smkh_blocked(void){
 return uh_busy()||smkh_busy()||mm_on||ctl_seq_run||rec||notes_down||
        fm1_in.keys||ctl_sustain||!engine_quiet();
}
static void smkh_notice(unsigned status){
 smkh_status=status;
 dirty_hdr=dirty_page=1;
}
static void smkh_check_prompt(void){
 if(smkh_status==SMKH_CONFIRM && (page!=PG_USBHOST||layer||mm_on||
    fm1_ms-smkh_asked>=8000u||!uh_idle()||smkh_blocked()))
  smkh_notice(0);
 else if(smkh_status==SMKH_PC && uh_idle())smkh_notice(0);
 else if(smkh_status==SMKH_BUSY && (page!=PG_USBHOST||!smkh_blocked()))smkh_notice(0);
}
static uint32_t smkh_buttons(uint32_t b){
 if(smkh_status!=SMKH_CONFIRM || !b)return b;
 smkh_check_prompt();
 if(smkh_status!=SMKH_CONFIRM)return b;
 smkh_notice(0);
 if(b==(1u<<BTN_RIGHT)){
  usb.host_ok=1;  /* IRQ activity revokes this. Task checks the bus again. */
  usb_host_switch(1);
  return 0;
 }
 return b & ~((1u<<BTN_LEFT)|(1u<<BTN_RIGHT));
}
static void smkh_turn(unsigned k,int e){
 if((k || e<0) && smkh_status>=SMKH_CONFIRM)smkh_notice(0);
 if(!k){
  if(e>0&&!uh.on){
   if(smkh_blocked())smkh_notice(SMKH_BUSY);
   else if(!uh_pc_seen())usb_host_switch(1);
   else if(!uh_idle())smkh_notice(SMKH_PC);
   else if(smkh_status!=SMKH_CONFIRM){
    smkh_asked=fm1_ms;
    smkh_notice(SMKH_CONFIRM);
   }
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
 const char *hint=smkh_status==SMKH_PC?"UNPLUG PC / WAIT":
  smkh_status==SMKH_BUSY?"STOP / RELEASE":!uh.on?"HOST NEEDS POWER":
  smkh_status==UH_MSG_LOW?"LOW SPEED":smkh_status==UH_MSG_NOMIDI?"NO MIDI":
  smkh_status==UH_MSG_TXOFF?"TX ERROR":uh.run?(uh.out_mps?"MIDI READY":"MIDI IN ONLY"):"WAIT FOR MIDI";
 for(unsigned y=0;y<240;y+=120){
  mui_begin(y);zm_head("USB HOST","GLOBE",'G');
  mui_border(117,5,56,22,C_AMBER);
  zm_center(145,8,"BETA",16,C_AMBER);
  if(smkh_status==SMKH_CONFIRM){
   zm_center(120,71,"PC UNPLUGGED?",32,C_CREAM);
   mui_border(4,128,112,73,C_RULE);
   mui_border(124,128,112,73,C_AMBER);
   zm_center(60,137,"< NO",32,C_CREAM);
   zm_center(180,137,"YES >",32,C_AMBER);
   zm_center(60,176,"DEVICE",16,C_DIMT);
   zm_center(180,176,"HOST",16,C_AMBER);
   zm_center(120,218,"USE ARROW BUTTONS",16,C_CREAM);
   mui_end(y);continue;
  }
  for(unsigned i=0;i<4;i++){
   int x=4+(int)(i%2)*120,top=54+(int)(i/2)*76;
   mui_border(x,top,112,74,C_RULE);zm_text(x+7,top+7,labels[i],16,C_AMBER);
   zm_value(x+4,top+30,values[i],104,C_CREAM);
  }
  zm_center(120,222,hint,16,C_DIMT);mui_end(y);
 }
}
