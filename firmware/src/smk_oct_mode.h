/* SPDX-License-Identifier: GPL-3.0-only
 * Both edges must be fresh. Consume the chord through the last release,
 * including the first scan after a mode transition or power-up. */
#define SMK_OCTS ((1u<<BTN_OCT_DOWN)|(1u<<BTN_OCT_UP))
static unsigned oct_pending,oct_since,oct_blocked=1;
static void oct_cancel(void){
 oct_pending=0;
 oct_blocked=!!(fm1_in.buttons&SMK_OCTS);
}
static int oct_mode_poll(uint32_t *b,uint32_t *rel){
 unsigned held=fm1_in.buttons&SMK_OCTS,down=*b&SMK_OCTS;
 *b&=~SMK_OCTS;*rel&=~SMK_OCTS;
 if(oct_blocked){oct_cancel();return 0;}
 if(oct_pending==SMK_OCTS){
  if(held!=SMK_OCTS){
   oct_cancel();
   if(!mm_on)*b|=SMK_OCTS; /* legacy short Synth reset */
  }else if((unsigned)(fm1_ms-oct_since)>=1000u){
   oct_cancel();return 1;
  }
  return 0;
 }
 if(oct_pending && !(held&oct_pending)){
  *b|=oct_pending;oct_pending=0;
 }
 oct_pending|=down;
 if(held & ~oct_pending){oct_cancel();return 0;}
 if(oct_pending==SMK_OCTS && held==SMK_OCTS)oct_since=fm1_ms;
 else if(!held){*b|=oct_pending;oct_pending=0;}
 return 0;
}
