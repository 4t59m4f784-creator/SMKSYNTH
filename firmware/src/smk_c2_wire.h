/* SPDX-License-Identifier: GPL-3.0-only
 * C2: 15 inventory, 16 stage, 17 apply. Header and data share the frame CRC.
 * Header: C2PT, slot, reserved, SEQ4 size u16, two CRC32s, token u16, offset u16.
 * An incomplete session never touches the active pattern. */
static unsigned c2_mask(void);
static int c2_ready(void);
static void c2_stage(unsigned offset,unsigned size,const uint8_t *data,unsigned length);
static int c2_commit(unsigned slot,unsigned size,unsigned pc,unsigned sc);
static unsigned c2_received;
static uint8_t c2_header[18];
static unsigned c2_u16(const uint8_t *p){return p[0]+256u*p[1];}
static int c2_command(unsigned cmd,unsigned off,unsigned n,const uint8_t *p,uint8_t *out,unsigned *len){
 if(b2_pending||b2_latched)return 2;
 if(cmd==15){
  if(b1_active||!c2_ready())return 2;
  if(n||off)return 4;
  b2_put(out,c2_mask());*len=4;return 0;
 }
 if(n<20||memcmp(p,"C2PT",4)||p[4]>=16||p[5]||off!=c2_u16(p+18))return 4;
 unsigned size=c2_u16(p+6),total=size+380u;
 if(size!=13416&&size!=14448&&size!=14460&&size!=14476)return 4;
 if(!c2_received){
  if(b1_active||!c2_ready()||!b1_can_begin())return 2;
  if(off||cmd!=16||n==20)return 3;
  memcpy(c2_header,p,18);
 }else if(!b1_active||memcmp(c2_header,p,18))return 3;
 unsigned end=off+n-20;
 if(cmd==16){
  if(n==20||end>total||off>c2_received)return 4;
  if(off<c2_received){
   if(end!=c2_received)return 4; /* repeat after lost ACK */
  }else{
   c2_stage(off,size,p+20,n-20);
   c2_received=end;b1_active=1;
  }
 }else{
  if(n!=20||off!=total||c2_received!=total)return 4;
  c2_received=b1_active=0;
  if(!b1_can_begin()||!c2_ready())return 2;
  int rc=c2_commit(p[4],size,b2_le(p+8),b2_le(p+12));
  if(rc)return rc;
 }
 memcpy(out,p,18);out[18]=(uint8_t)end;out[19]=(uint8_t)(end>>8);*len=20;
 return 0;
}
