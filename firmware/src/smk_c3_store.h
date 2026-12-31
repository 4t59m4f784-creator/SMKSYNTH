/* SPDX-License-Identifier: GPL-3.0-only
 * C3PS: one slot, expected prior sector CRC, one 80-byte patch.
 * B2_STAGE doubles as a redo buffer only while no full recovery is pending.
 * All metadata fits outside the 4056 bytes of program data. */
_Static_assert(PSECT_AT==0x99000u && SETTINGS_MAX>=4056,"C3 address");
static int c3_patch_ok(const uint8_t*);
static void c3_refresh(unsigned,const uint8_t*);
#define C3_MAGIC 0x33534d50u
static int c3_armed;
static int c3_replay(void){
    uint32_t h[8],crc,zero=0;
    if(b2_read(B2_STAGE,h,sizeof h))return 5;
    if(h[0]!=C3_MAGIC||h[1]!=~C3_MAGIC||h[2]>=2||h[5]!=b1_crc((uint8_t*)h,20)||h[6]!=0||h[7]!=~0u)return 0;
    if(b2_read(B2_STAGE+32,sector_scratch,4056)||b1_crc(sector_scratch,4056)!=h[3]||memcmp(sector_scratch,"BOVP",4))return 6;
    uint32_t at=PSECT_AT+h[2]*4096u,head[3];
    if(b2_read(at,head,12)||b2_flash_crc(at+12,4056,&crc))return 5;
    int valid=head[0]==SETTINGS_MAGIC&&head[1]==4056&&head[2]==crc;
    /* Never replay a stale stage over a different valid later save. */
    if(!valid||crc==h[4]){
        if(sector_save(at,sector_scratch,4056))return 5;
        if(b2_read(at,head,12)||head[0]!=SETTINGS_MAGIC||head[1]!=4056||head[2]!=h[3]||
           b2_flash_crc(at+12,4056,&crc)||crc!=h[3])return 6;
    }
    if(b2_write(B2_STAGE+28,&zero,4))return 5;
    c3_armed=0;
    return 0;
}
static int c3_store(unsigned slot,uint32_t expected,const uint8_t*patch){
    if(slot>=99||!c3_patch_ok(patch))return 4;
    unsigned i=slot/50,j=slot%50;
    uint32_t at=PSECT_AT+i*4096u,crc,head[3],h[8]={C3_MAGIC,~C3_MAGIC,i,0,0,0,0,~0u};
    uint8_t *p=sector_scratch;
    if(b2_flash_crc(at,4096,&crc)||crc!=expected||b2_read(at,head,12)||b2_read(at+12,p,4084))return 6;
    for(unsigned k=4056;k<4084;k++)if(p[k]!=255)return 6;
    if(head[0]==~0u&&head[1]==~0u&&head[2]==~0u){
        for(unsigned k=0;k<4056;k++)if(p[k]!=255)return 6;
        memset(p,0,4056);memcpy(p,"BOVP",4);
    }else if(head[0]!=SETTINGS_MAGIC||head[1]!=4056||head[2]!=b1_crc(p,4056)||memcmp(p,"BOVP",4))return 6;
    h[4]=head[2];
    p[4+j]=1;memcpy(p+56+80*j,patch,80);
    h[3]=b1_crc(p,4056);h[5]=b1_crc((uint8_t*)h,20);
    if(b2_erase(B2_STAGE)||b2_write(B2_STAGE+32,p,4056)||b2_flash_crc(B2_STAGE+32,4056,&crc)||crc!=h[3]||
       b2_write(B2_STAGE,h,24)||b2_flash_crc(B2_STAGE,24,&crc)||crc!=b1_crc((uint8_t*)h,24))return 5;
    c3_armed=1;
    if(b2_write(B2_STAGE+24,h+6,4)||c3_replay()||c3_armed){
        /* Refuse further saves until reboot replays the staged sector. */
        flash_ok=0;return 5;
    }
    c3_refresh(i,p);
    return 0;
}
