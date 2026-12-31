/* SPDX-License-Identifier: GPL-3.0-only
 * SU3: transport tempo and display integration. Existing pattern/map ABI. */
#pragma once
static uint32_t su3_last_bpm;
static unsigned su3_bpm(void){return ctl_ext_quarter?60u*FS/ctl_ext_quarter:ctl_tempo;}
static void su3_bpm_text(char*s){fmt_u(s,su3_bpm());scat(s,ctl_ext_quarter?"BPM E":"BPM");}
static void su3_bpm_draw(int x,int y){char s[16];su3_bpm_text(s);zm_text(x-(int)zm_width(s,16),y,s,16,C_CREAM);}
static void su3_tempo_turn(int e){
 unsigned bpm=(unsigned)clampi((int)set.tempo+e,40,240);if(bpm==set.tempo)return;
 set.tempo=(uint8_t)bpm;ctl_tempo=bpm;set_dirty=1;set_t=fm1_ms;su2_redraw();
}
static void su3_source_set(unsigned source){
 source=!!source;if(source==ctl_pattern_tempo)return;ctl_pattern_tempo=source;
 if(source&&pattern_tempo(&pat)){set.tempo=(uint8_t)pattern_tempo(&pat);ctl_tempo=set.tempo;set_dirty=1;set_t=fm1_ms;}
 zm_system_changed();su2_redraw();
}
static void su3_clock_set(unsigned internal){
 if(set.sync_int==internal)return;
 set.sync_int=internal;set_dirty=1;set_t=fm1_ms;
 if(internal){ctl_ext_quarter=0;clk_n=0;}
 su2_redraw();
}
static void global_tr_turn(unsigned k,int delta){
 if(k!=1u&&k!=2u)return;
 ctl_global_tr=k==1u?0:clampi(ctl_global_tr+delta,-12,12);
 su2_redraw();
}
static void su3_tempo_draw(void){
 char live[12],saved[12];
 fmt_u(live,su3_bpm());if(ctl_ext_quarter)scat(live," E");
 unsigned bpm=pattern_tempo(&pat);if(bpm)fmt_u(saved,bpm);else mui_copy(saved,"--");
 char tr[8],hint[28]="K2 RESET TR   PAT BPM ";
 fmt_s(tr,ctl_global_tr);scat(hint,saved);
 const char *values[]={ctl_pattern_tempo?"PATTERN":"MASTER",live,tr,set.sync_int?"INT":"AUTO"};
 const char *labels[]={"K1 SRC","K5 LIVE","K3 TRANSPOSE","K4 CLOCK"};
 for(unsigned y=0;y<240;y+=120){
  mui_begin(y);zm_head("TEMPO / TR","GLOBE",'G');
  for(unsigned i=0;i<4;i++){
   int x=4+(int)(i%2)*120,top=54+(int)(i/2)*76;
   mui_border(x,top,112,74,C_RULE);zm_text(x+7,top+7,labels[i],16,C_AMBER);
   zm_value(x+4,top+30,values[i],104,C_CREAM);
  }
  zm_center(120,222,zm_theme_pending?"WAIT: STOP / RELEASE":hint,16,C_DIMT);mui_end(y);
 }
}
static void su3_ui_poll(void){
 uint32_t bpm=su3_bpm();if(bpm==su3_last_bpm)return;su3_last_bpm=bpm;
 if(mm_on)return;
 dirty_hdr=dirty_page=1;zm_footer_hash=0;
}
