# SPDX-License-Identifier: GPL-3.0-only
"""Exercise real SMK USB polling, role switch and panel code with synthetic SIE registers.
Run python3 tests/host_handoff_test.py. Requires a C11 compiler, no MIDI device.
"""
from pathlib import Path
import os, shlex, subprocess, shutil, tempfile

ROOT = Path(__file__).resolve().parents[1]
# Replace the board HAL only in an isolated copy. Keep the synth, driver and timers' logic.
mock = r"""
#include <assert.h>
#define SMK_HOST 1
#define FELUCCA_OTA 1
#define FELUCCA_UAC 1
#define RING_PUBLISH() ((void)0)
static unsigned reg[256], index_rd, host_attaches;
#define fm1_usb_sie_on() 1
#define fm1_usb_sie_done() 1
#define fm1_usb_sie_rd_start(r) (index_rd=(r))
#define fm1_usb_sie_wr_start(r,v) (reg[r]=(v))
#define fm1_usb_sie_data() reg[index_rd]
#define fm1_usb_sof_take() 0
#define fm1_usb_reset() memset(reg,0,sizeof reg)
#define fm1_usb_off() ((void)0)
#define fm1_usb_host_attach(p) (++host_attaches)
#define fm1_usb_attach(p) ((void)0)
#define fm1_usb_line() 0
#define fm1_usb_ep_enable(m) ((void)0)
#define fm1_usb_ep_txbuf(n,p) ((void)0)
#define fm1_usb_ep_rxbuf(n,p) ((void)0)
#define fm1_usb_ep_send(n,p,s) ((void)0)
#define fm1_usb_ep0_buf(p) ((void)0)
#define fm1_usb_ep0_send(p,n) ((void)0)
#define fm1_usb_ep4_txbuf(p) ((void)0)
#define fm1_usb_ep4_send(p,n) ((void)0)
#define fm1_usb_rx_sync() ((void)0)
#define fm1_wdt_feed() (++fm1_ms)
#define fm1_delay_ms(n) (fm1_ms+=(n))
static uint32_t fm1_ticks(void){return fm1_ms*24000u;}
#include "usb.c"
static uint32_t ota_now_ms(void){return fm1_ms;}
static void ota_idle(void){}
"""
test = r"""
#define main synth_main
#include "obervave.c"
#undef main
#define LEFT (1u<<BTN_LEFT)
#define RIGHT (1u<<BTN_RIGHT)
static void tick(unsigned ms){
 while(ms--){
    ++fm1_ms;
    usb_poll();
    usb_poll();
    smkh_check_prompt();
 }
}
static void ask(void){
 smkh_turn(0,1);
 assert(!uh.want && smkh_status==SMKH_CONFIRM);
}
static void accept(void){
 ask();
 assert(smkh_buttons(RIGHT)==0);
 assert(uh.want && !uh.on);
}
static void commit(void){
 usb_host_task(fm1_ms);
 smkh_poll();
}
static void active(void){
 for(int i=0;i<600;i++){reg[S_FRAME1]=(i+1)&255;tick(1);}
 smkh_turn(0,1);
 assert(!uh.want && smkh_status==SMKH_PC);
}
int main(void){
 page=PG_USBHOST;
 usb_start();
 smkh_turn(0,1);commit();assert(uh.on);
 smkh_turn(0,-1);commit();assert(usb.up && !uh.on);
 for(unsigned i=0;i<50;i++){
   reg[S_INTRUSB]=4; tick(1);reg[S_INTRUSB]=0;
   active(); /* enumeration before SET_CONFIGURATION */
   usb.config=1;active();
   reg[S_INTRUSB]=1;tick(1);reg[S_INTRUSB]=0;
   tick(300);smkh_turn(0,1);assert(!uh.want && smkh_status==SMKH_PC);
   tick(250);ask();assert(smkh_buttons(LEFT)==0 && !uh.want);
   ask();assert(!smkh_buttons(LEFT|RIGHT) && !uh.want);
   ask();tick(8001);assert(smkh_status!=SMKH_CONFIRM && !uh.want && usb.config);
   ask();page=PG_GLOBAL;tick(1);page=PG_USBHOST;assert(smkh_status!=SMKH_CONFIRM);
   ask();rec=1;tick(1);rec=0;assert(smkh_status!=SMKH_CONFIRM);
   ask();reg[S_INTRUSB]=2;tick(1);reg[S_INTRUSB]=0;
   assert(smkh_status!=SMKH_CONFIRM && !uh.want && usb.config);
   tick(600);accept();reg[S_FRAME1]++;commit(); /* changed before poll */
   assert(!uh.on && !uh.want && usb.up && usb.config);
   tick(600);accept();reg[S_INTRUSB]=4;tick(1);reg[S_INTRUSB]=0;commit();
   assert(!uh.on && !uh.want && usb.up && !usb.config);
   usb.config=1;tick(600);accept();sx_collect=1;commit();sx_collect=0;
   assert(!uh.on && !uh.want && usb.up && usb.config);
   usb.frame_same=65534;tick(50);assert(usb.frame_same==65535);
   accept();commit();
   assert(uh.on && host_attaches==i+2 && !usb.config && !usb.host_ok);
   smkh_turn(0,-1);commit();assert(usb.up && !uh.on && !usb.pc_seen);
 }
 puts("PASS 50 DEVICE / HOST round trips, explicit arrows, timeout, resume and transfer guards");
 return 0;
}
"""
with tempfile.TemporaryDirectory() as tmp:
    tree = Path(tmp)
    shutil.copytree(ROOT/'firmware',tree/'firmware')
    for name in ['host_phy.h','fm1_usb.h']:
        (tree/'firmware/hal'/name).write_text('')
    (tree/'tests').mkdir()
    host=(ROOT/'tests/host.c').read_text().replace('host_out','host_output_name')
    (tree/'tests/host.c').write_text(host.replace('static int midi_get(',mock+'\nstatic int midi_get('))
    (tree/'handoff.c').write_text(test)
    subprocess.run([os.environ.get('CC','cc'),'-std=c11','-D_DEFAULT_SOURCE','-O1',*shlex.split(os.getenv('CFLAGS','')),'-DOBV_HOST','-DOBV_DUAL_CORE=1',
                    '-DBOARD_SMK37=1','-Dsection(x)=unused','-Ifirmware/src','-Ifirmware/gen',
                    'handoff.c','-lm','-o','verify'],cwd=tree,check=True)
    subprocess.run(['./verify'],cwd=tree,check=True)
