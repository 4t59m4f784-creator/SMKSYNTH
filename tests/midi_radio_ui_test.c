/* SPDX-License-Identifier: GPL-3.0-only */
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

enum { MM_RADIO_CLOSED, MM_RADIO_MENU, MM_RADIO_BLE, MM_RADIO_WIFI };
enum { NATIVE_WIFI=1, NATIVE_BLE=2, WIFI_AP_STARTING, WIFI_AP_UP, WIFI_AP_FAILED };
enum { C_PANEL, C_DIMT, C_CREAM, C_RULE, C_AMBER, C_RED, FONT_S };
enum { SMK_RTP_BASE_PORT=5004, PLAT_WIFI_AP_KEY_MAX=64 };
#define RGB(r,g,b) (((r)>>3)<<11 | ((g)>>2)<<5 | ((b)>>3))
#define BLE_DEVICE_NAME "SMKSYNTH"

static unsigned mm_radio_view=MM_RADIO_WIFI, native_radios=NATIVE_WIFI;
static unsigned ap_state=WIFI_AP_STARTING;
static uint32_t fm1_ms, mm_draw_t;
static int cv_oy;
static bool mm_radio_refresh=true, mm_screen_dirty, native_rails_ready=true, native_wifi_error;
static struct { bool ble_up; struct { bool connected; } rtp; } native_wireless;
static char native_ip[16];
static unsigned draws, rows[4], height, labels;

enum { STARTING=1, IP=2, PORT=4, KEY=8, WAITING=16, CONNECTED=32 };

static void record_text(const char *text)
{
    if (!strcmp(text,"STARTING")) labels|=STARTING;
    if (!strcmp(text,"192.168.4.1")) labels|=IP;
    if (!strcmp(text,"5004")) labels|=PORT;
    if (!strcmp(text,"ExampleKey01")) labels|=KEY;
    if (!strcmp(text,"WAITING FOR MIDI")) labels|=WAITING;
    if (!strcmp(text,"MIDI CONNECTED")) labels|=CONNECTED;
}

#define cv_line2(...) ((void)0)
#define cv_pset(...) ((void)0)
#define cv_disc(...) ((void)0)
#define cv_rect(...) ((void)0)
#define mui_border(...) ((void)0)
#define cv_text(x,y,f,text,c) record_text(text)
#define zm_text(x,y,text,z,c) record_text(text)
#define zm_center(x,y,text,z,c) record_text(text)
#define blend565(a,b,c) ((a) | (b) | (c))

static void cv_begin(unsigned width, unsigned h, unsigned color)
{
    assert(width==240 && h<=120 && color==C_PANEL);
    height=h;
}

static void mui_end(unsigned y)
{
    assert(draws<4 && y+height<=240);
    rows[draws++]=y;
    cv_oy=0;
}

static int plat_wifi_ap_state(void) { return (int)ap_state; }
static void plat_wifi_ap_name(char *name) { strcpy(name,"SMKSYNTH-ABCD"); }
static void plat_wifi_ap_default_key(char *key) { strcpy(key,"ExampleKey01"); }
static char *put_dec(char *out,unsigned value) { return out+sprintf(out,"%u",value); }

#include "../firmware/src/smk_midi_radio_ui.h"

static void update(uint32_t now)
{
    draws=labels=0;
    fm1_ms=now;
    mui_draw_radio();
}

int main(void)
{
    update(0);
    assert(draws==4 && labels==STARTING);
    update(200);
    assert(draws==0);
    ap_state=WIFI_AP_UP;
    update(300);
    assert(draws==0); /* AP state can change before the address arrives. */
    strcpy(native_ip,"192.168.4.1");
    update(400);
    assert(draws==2 && rows[0]==42 && rows[1]==162);
    assert(labels==(IP|PORT|KEY|WAITING));

    native_wireless.rtp.connected=true;
    update(450);
    assert(draws==0);
    update(500);
    assert(draws==1 && rows[0]==162 && labels==CONNECTED);
    update(1000);
    assert(draws==0);

    native_radios|=NATIVE_BLE;
    update(1001);
    assert(draws==0); /* The Wi-Fi page has no dynamic Bluetooth indicator. */
    native_wireless.rtp.connected=false;
    update(1200);
    assert(draws==1 && rows[0]==162 && labels==WAITING);
    native_radios&=~NATIVE_WIFI;
    update(1201);
    assert(draws==3 && !(labels&(IP|PORT|KEY|CONNECTED)));
    puts("wireless UI transition and redraw checks passed");
    return 0;
}
