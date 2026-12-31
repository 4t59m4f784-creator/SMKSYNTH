/* SPDX-License-Identifier: GPL-3.0-only */
_Static_assert(sizeof(pattern_t)==14476 && sizeof(psnd_t)==380 && NPAT==16,"C2 format");
static unsigned c2_mask(void){return pat_used&65535u;}
static int c2_ready(void){
 for(unsigned i=0;i<NPAT;i++)if(pf_role[i])return 0;
 return !ctl_seq_run&&!rec&&!pat_queue&&!ctl_pat_swap&&!pend_slot&&!pat_next&&!entry_n&&!rec_down&&!kb_pad_down&&!pb_busy()&&!copy_arm&&!preset_down;
}
/* pat_old belongs to automatic storage only. Manual storage never sets
 * ctl_pat_keep. psnd_tmp is idle for the duration of the USB input lock. */
static void c2_stage(unsigned off,unsigned size,const uint8_t *p,unsigned n){
 if(off<size){
  unsigned a=n<size-off?n:size-off;
  memcpy((uint8_t*)&pat_old+off,p,a);p+=a;off+=a;n-=a;
 }
 if(n)memcpy((uint8_t*)&psnd_tmp+(off-size),p,n);
}
static int c2_validate(pattern_t *p,psnd_t *s,unsigned size){
 if(p->magic!=PAT_MAGIC||s->magic!=PSN2_MAGIC||s->mx.dv_type>=NDV||((s->mx.solo|s->mx.mute)&~15u))return 0;
 if(size==PAT_LEGACY_BYTES)drum_pattern_init(p);
 if(size<=PAT_DRUM_BYTES)keyboard_pattern_init(p);
 else if(size==PAT_SL1_BYTES)keyboard_second_init(p);
 if(p->drum_magic!=DRUM_SEQ_MAGIC||p->keyboard_magic!=KEYBOARD_MAGIC||p->keyboard2_magic!=KEYBOARD2_MAGIC||
    !keyboard_valid(&p->keyboard)||!keyboard_valid(&p->keyboard_alt)||p->keyboard_selected>1)return 0;
 if(p->auto_magic!=AUTO_MAGIC)auto_init(p);
 for(unsigned i=0;i<NFXP;i++)if(s->mx.fx[i]>PDEF[P_CHO_RATE+i].max)return 0;
 for(unsigned t=0;t<NTRK;t++){
  const seqtrk_t *k=&p->trk[t];
  if(k->len>SEQ_STEPS||k->div>=NDIV||k->swing>100||p->drum_valid[t]>1||s->prog[t]>=NPROG||
     s->edited[t]>1||!c1_valid(&s->p[t]))return 0;
  if(s->mx.lvl[t]>127||s->mx.cho[t]>127||s->mx.dly[t]>127||s->mx.rev[t]>127||s->mx.drv[t]>127||
     s->mx.pan[t]<-64||s->mx.pan[t]>64)return 0;
  for(unsigned j=0;j<SEQ_STEPS;j++){
   const step_t *st=&p->st[t][j];
   if(st->chance>100||st->vel>127||st->nudge>127||st->gate>127||(st->ratch&~(STEP_OFF|3u)))return 0;
   for(unsigned i=0;i<SEQ_CHORD;i++)if(st->note[i]>127)return 0;
  }
  for(unsigned l=0;l<NLANE;l++){
   lane_t *a=&p->lane[t][l];if(a->param==AUTO_NONE)continue;
   if(a->param>=NPARAM)return 0;
   for(unsigned j=0;j<SEQ_STEPS;j++)if(a->v[j]!=AUTO_NONE&&a->v[j]>obv_param_max(&s->p[t],a->param))return 0;
  }
 }
 return 1;
}
static int c2_commit(unsigned slot,unsigned size,unsigned pc,unsigned sc){
 pattern_t *p=&pat_old;psnd_t *s=&psnd_tmp;
 if(slot>=NPAT||!c2_ready()||ctl_seq_run||rec)return 2;
 if(b1_crc((uint8_t*)p,size)!=pc||b1_crc((uint8_t*)s,sizeof *s)!=sc||!c2_validate(p,s,size))return 4;
 if(!c2_temp){
  c2_before.magic=PSN2_MAGIC;mx_from_set(&c2_before.mx);
  for(unsigned i=0;i<NTRK;i++){
   c2_before.p[i]=live_p[i];c2_before.prog[i]=trk_prog[i];c2_before.edited[i]=trk_edited[i];
  }
 }
 endless_reset();ctl_panic=1;
 pat=*p;seq_trk=pattern_focus(&pat);keyboard_pattern_epoch++;endless_recall();keyboard_pattern_gains(&pat);
 if(ctl_pattern_tempo&&pattern_tempo(&pat))ctl_tempo=set.tempo=(uint8_t)pattern_tempo(&pat);
 for(unsigned i=0;i<NFXP;i++)s->p[0].v[P_CHO_RATE+i]=s->mx.fx[i];
 fm1_irq_off();
 for(unsigned t=0;t<NTRK;t++){
  live_p[t]=s->p[t];trk_prog[t]=set.tprog[t]=s->prog[t];trk_edited[t]=s->edited[t];
  pf_active[t]=255;obv_park_valid[t]=0;
 }
 ctl_part_reset|=15u;fm1_irq_on();
 set.prog=set.tprog[0];mx_to_set(&s->mx);
 set.pat=slot_sel=slot;c2_temp=slot+1u;
 pat_edited=1;pat_edit_t=undo_ok=0;
 memset(seq_cur,0,sizeof seq_cur);memset(seq_pg,0,sizeof seq_pg);
 smk_controls_epoch++;zm_scope=zm_focus_on=c1_overlay=0;
 pf_nav(2);obv_context_refresh();save_ui_restore=1;
 return 0;
}
