/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 zvenson (OberVave; the Firmware Hub's look)
 * Copyright (C) 2026 illuminus5 (Skiff: the idea, a loader that draws, its 5 x 7 letters and the order of things) */
/* C1 • shared between the RAM loader and the application. */
#define LDR_COLOUR 0x3DFFu
#define LDR_BG 0x0842u
#define LDR_INK 0xFFFFu
#define LDR_SUB 0xA579u
#define LDR_DIM 0x1966u
#define LDR_AUTHOR "Marcus Padrini"
#define LDR_MIX(a, b) ((((a) >> 11) + ((b) >> 11)) / 2u << 11 | ((((a) >> 5) & 63u) + (((b) >> 5) & 63u)) / 2u << 5 | \
                       (((a) & 31u) + ((b) & 31u)) / 2u)
#define LDR_TAIL LDR_MIX(LDR_COLOUR, LDR_DIM)   /* the waiting light's afterglow: halfway to a segment off */

/* the letters the screens use (others: a space): capitals, digits and % */
static const char LDR_CH[] = "ABCDEFGHIKLMNOPRSTUVWXY0123456789%arcusPdini";
static const uint8_t LDR_FONT[sizeof LDR_CH - 1u][7] = {         /* rows, bit 4 the left dot */
    {0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11}, {0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E},   /* A B */
    {0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E}, {0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E},   /* C D */
    {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F}, {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10},   /* E F */
    {0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F}, {0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11},   /* G H */
    {0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E}, {0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11},   /* I K */
    {0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F}, {0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11},   /* L M */
    {0x11, 0x11, 0x19, 0x15, 0x13, 0x11, 0x11}, {0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E},   /* N O */
    {0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10}, {0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11},   /* P R */
    {0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E}, {0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04},   /* S T */
    {0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E}, {0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04},   /* U V */
    {0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0A}, {0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11},   /* W X */
    {0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04},                                               /* Y */
    {0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E}, {0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E},   /* 0 1 */
    {0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F}, {0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E},   /* 2 3 */
    {0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02}, {0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E},   /* 4 5 */
    {0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E}, {0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08},   /* 6 7 */
    {0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E}, {0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C},   /* 8 9 */
    {0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03},                                               /* % */
    {0,0,14,1,15,17,15},{0,0,22,25,16,16,16},{0,0,15,16,16,16,15},
    {0,0,17,17,17,19,13},{0,0,15,16,14,1,30},{30,17,17,30,16,16,16},
    {1,1,15,17,17,17,15},{4,0,12,4,4,4,14},{0,0,30,17,17,17,17},{4,0,12,4,4,4,14},
};
#define LDR_SEGS 20u                     /* the segments: 9 px and a 2 px gap, 218 px, centred */
#define LDR_SEG_W 9u
#define LDR_SEG_X 11u
#define LDR_SEG_Y 150u
#define LDR_SEG_H 10u

static uint32_t ldr_missing;                        /* letters drawn as gaps: 0 (ldr_screen_test) */
static uint32_t ldr_len(const char *t)
{
    uint32_t n = 0;
    while (t[n])
        n++;
    return n;
}
static void ldr_text(uint32_t y, uint32_t s, uint16_t c, const char *t)   /* centred, a dot s x s px */
{
    uint32_t n = ldr_len(t), x, r, k, i, b;
    if (!n)
        return;
    for (x = (240u - (n * 6u - 1u) * s) / 2u; *t; t++, x += 6u * s) {
        for (k = 0; LDR_CH[k] && LDR_CH[k] != *t; k++)
            ;
        if (!LDR_CH[k]) {
            ldr_missing += *t != ' ';                   /* (a letter the font lacks: a gap) */
            continue;
        }
        for (r = 0; r < 7u; r++)
            for (i = 0; i < 5u; i = b) {                /* each run of dots in the row: one fill */
                for (; i < 5u && !(LDR_FONT[k][r] >> (4u - i) & 1u); i++)
                    ;
                for (b = i; b < 5u && (LDR_FONT[k][r] >> (4u - b) & 1u); b++)
                    ;
                if (b > i)
                    lcd_fill(x + i * s, y + r * s, (b - i) * s, s, c);
            }
    }
}
static void ldr_seg(uint32_t i, uint16_t c)
{
    lcd_fill(LDR_SEG_X + i * (LDR_SEG_W + 2u), LDR_SEG_Y, LDR_SEG_W, LDR_SEG_H, c);
}
static void ldr_say(const char *what, const char *sub)   /* the status and what to do */
{
    lcd_fill(0, 92, 240, 46, LDR_BG);
    ldr_text(94, 2, LDR_INK, what);
    ldr_text(122, 1, LDR_SUB, sub);
}
static void ldr_percent(uint32_t p)                  /* "57%" under the segments; 0xFFFF: none */
{
    char t[5];
    uint32_t n = 0;
    lcd_fill(0, 170, 240, 22, LDR_BG);
    if (p > 100u)
        return;
    if (p >= 100u)
        t[n++] = '1';
    if (p >= 10u)
        t[n++] = (char)('0' + p / 10u % 10u);
    t[n++] = (char)('0' + p % 10u);
    t[n++] = '%';
    t[n] = 0;
    ldr_text(170, 3, LDR_INK, t);
}

static uint32_t ldr_lit;                            /* segments lit for the write */
static uint32_t ldr_pct = 0xFFFFu;                  /* the percent on the screen */
static uint8_t ldr_writing;                         /* WRITING is on the screen */
static uint8_t ldr_idle = 1;                        /* the waiting light runs (not after a write, nor a failure) */
static uint32_t ldr_pos, ldr_next;                  /* the waiting light: its segment (0..37, to and fro), its next move */
#include "smk_c1_logo.h"
static void c1_screen(const char *title,const char *hint)
{
    lcd_fill(0,0,240,240,LDR_BG);
    for(unsigned i=0;i<sizeof c1_runs;i+=3)
        lcd_fill(c1_runs[i],34+c1_runs[i+1],c1_runs[i+2],1,0xFD35);
    lcd_fill(60,76,120,2,LDR_COLOUR);
    ldr_say(title,hint);
    for(unsigned i=0;i<LDR_SEGS;i++)ldr_seg(i,LDR_DIM);
    ldr_text(212,2,LDR_SUB,LDR_AUTHOR);
    ldr_idle=1;ldr_pos=ldr_next=ldr_lit=ldr_writing=0;ldr_pct=0xffff;
    lcd_sync();
}
static void ldr_screen(void)
{
    lcd_init();
    c1_screen("UPDATE MODE","WAITING FOR INSTALL");
}
static uint32_t ldr_at(uint32_t pos) { return pos < LDR_SEGS ? pos : 2u * LDR_SEGS - 2u - pos; }   /* to and fro */
static void ldr_anim(uint32_t ms)                   /* while it waits: a light runs to and fro, its afterglow behind */
{
    uint32_t n = 2u * LDR_SEGS - 2u;
    if (!ldr_idle || (int32_t)(ms - ldr_next) < 0)
        return;
    ldr_next = ms + 60u;                            /* (a step every 60 ms: across in 1.2 s) */
    ldr_seg(ldr_at((ldr_pos + n - 1u) % n), LDR_DIM);    /* the old afterglow goes out */
    ldr_seg(ldr_at(ldr_pos), LDR_TAIL);                  /* the light becomes the afterglow */
    ldr_pos = (ldr_pos + 1u) % n;
    ldr_seg(ldr_at(ldr_pos), LDR_COLOUR);
    lcd_sync();
}
static void c1_progress(uint32_t done, uint32_t total)
{
    uint32_t n = done * LDR_SEGS / total, i;         /* (the app area: below 2^32 / 20) */
    uint32_t p = done * 100u / total;               /* (the app area * 100: below 2^32) */
    if (!ldr_writing || n < ldr_lit) {              /* a write starts (again) */
        ldr_idle = 0;

        for (i = 0; i < LDR_SEGS; i++)
            ldr_seg(i, LDR_DIM);
        ldr_lit = 0;
        ldr_writing = 1;
        ldr_percent(ldr_pct = 0);
    }
    for (; ldr_lit < n && ldr_lit < LDR_SEGS; ldr_lit++)
        ldr_seg(ldr_lit, LDR_COLOUR);
    if (p > 100u)
        p = 100u;
    if (p != ldr_pct)                               /* (the number only when it changes: few fills) */
        ldr_percent(ldr_pct = p);
    lcd_sync();
}
static void ldr_bar(uint32_t done,uint32_t total)
{
    if(!ldr_writing)ldr_say("WRITING","DO NOT SWITCH OFF");
    c1_progress(done,total);
}
static void ldr_failed(void)                        /* a session that wrote nothing or stopped: the way out */
{
    uint32_t i;
    ldr_say("UPDATE FAILED", "INSTALL AGAIN");
    for (i = 0; i < LDR_SEGS; i++)
        ldr_seg(i, LDR_DIM);
    ldr_percent(ldr_pct = 0xFFFFu);
    lcd_sync();
    ldr_writing = 0;
    ldr_idle = 0;
}
