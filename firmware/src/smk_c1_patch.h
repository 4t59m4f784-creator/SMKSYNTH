/* SPDX-License-Identifier: GPL-3.0-only
 * Temporary USB audition only. No program selection or storage requests. */
_Static_assert(OBV_MANUAL_STORAGE && PATCH_BYTES==80 && NTRK==4,"C1 layout");
static uint32_t c1_part,c1_since,c1_overlay;
static int c1_valid(const patch_t *patch){
    const patch_t p=*patch;const uint8_t *raw=p.v;
    unsigned engine=obv_patch_engine(&p);
    /* Factory scene 05 uses the legacy octave tag in the DRUM-X kit byte.
     * Preserve it verbatim. The original voice engine uses kit % NDRUMKIT. */
    if(engine==OBV_VOICE || (engine==OBV_DRUMS && p.v[73]>=NDRUMKIT &&
       (p.v[73]<0xd0u||p.v[73]>0xd4u)))return 0;
    if(!memcmp(raw+74,"OVE",3) && (raw[77]!=1 || raw[78]!=engine || raw[79]!=(engine^0xa5)))return 0;
    if(!memcmp(raw+74,"SU",2) && !patch_sub_valid(&p))return 0;
    for(unsigned i=0;i<NPARAM;i++)if(p.v[i]>obv_param_max(&p,i))return 0;
    return 1;
}
static int c1_apply(unsigned t,const uint8_t *raw){
    patch_t p;
    if(t>=NTRK)return 4;
    memcpy(p.v,raw,PATCH_BYTES);
    if(!c1_valid(&p))return 4;
    /* FX belong to the song. Never let fx_sync copy incoming FX to settings. */
    if(!t)for(unsigned i=0;i<NFXP;i++)p.v[P_CHO_RATE+i]=live_p[0].v[P_CHO_RATE+i];
    fm1_irq_off();
    live_p[t]=p;
    ctl_part_reset|=1u<<t;
    fm1_irq_on();
    trk_edited[t]=1;
    obv_park_valid[t]=0;
    pf_active[t]=255;
    smk_controls_epoch++;
    if(seq_trk==t)obv_context_refresh();
    dirty_hdr=dirty_page=dirty_tags=dirty_steps=1;
    c1_part=t;c1_since=fm1_ms;c1_overlay=1;
    return 0;
}
