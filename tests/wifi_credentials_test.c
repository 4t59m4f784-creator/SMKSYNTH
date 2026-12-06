/* SPDX-License-Identifier: GPL-3.0-only */
#include <assert.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#include "wifi_nets.h"

#define PLAT_WIFI_STORE_SIZE WN_STORE_SIZE
#define MIDI_MAP_AT 0u

static bool flash_ok=true, read_failure;
static uint8_t flash[8192];
static unsigned writes, generated;
static int tear_after=-1;
static struct wn_store native_wifi_store, dormant_store;
static struct wn_store *radio_store=&dormant_store;
#define wn_st (*radio_store)

static uint32_t crc32(const void *data, unsigned n)
{
    const uint8_t *p=data;
    uint32_t c=0xffffffffu;
    while (n--) {
        c^=*p++;
        for (unsigned bit=0;bit<8;bit++) c=(c>>1) ^ (0xedb88320u & (0u-(c&1u)));
    }
    return ~c;
}

static int st_read(unsigned at, void *out, unsigned n)
{
    assert(at+n<=sizeof flash);
    if (read_failure) return -1;
    memcpy(out,flash+at,n);
    return 0;
}

static int fl_write(unsigned at,const uint8_t *data,unsigned n)
{
    assert(at+n<=sizeof flash);
    writes++;
    if (!tear_after) {
        flash[at]&=data[0];
        return -1;
    }
    if (tear_after>0) tear_after--;
    for (unsigned i=0;i<n;i++) {
        assert((flash[at+i]&data[i])==data[i]);
        flash[at+i]&=data[i];
    }
    return 0;
}

static int plat_wifi_ap_default_key(char *out)
{
    (void)out;
    if (wn_st.ap.set!=2u) {
        const char *key=generated++ ? "bcdefghjkmnp" : "abcdefghjkmn";
        memcpy(wn_st.ap.pmk,key,WN_AP_GEN_LEN);
        wn_st.ap.set=2u;
    }
    return 1;
}

#include "../firmware/src/smk_wifi_persist.h"

static void enable(unsigned slot)
{
    radio_store=&dormant_store;
    wn_reset(&wn_st);
    wn_reset(&native_wifi_store);
    native_wifi_restore(slot);
    radio_store=&native_wifi_store;
    if (!wn_st.ap.ssid_len) {
        const char ssid[]="SMKSYNTH-ABCD";
        memcpy(wn_st.ap.ssid,ssid,sizeof ssid-1u);
        wn_st.ap.ssid_len=sizeof ssid-1u;
    }
}

int main(void)
{
    memset(flash,0xff,sizeof flash);
    enable(1);
    assert(native_wifi_provision() && writes==2 && generated==1);
    const struct wn_apcfg original=wn_st.ap;
    enable(1);
    assert(native_wifi_provision() && writes==2 && generated==1);
    assert(!memcmp(&original,&wn_st.ap,sizeof original));

    /* Existing map save erases the alternate sector. The previous map and
     * key stay in the current slot until the alternate copy verifies. */
    radio_store=&dormant_store;
    assert(!wn_st.ap.ssid_len);
    native_wifi_restore(1); /* cold boot, no Wi-Fi or BLE initialized */
    assert(native_wifi_stored && native_wifi_save_record(1));
    memset(flash,0xff,4096);
    assert(native_wifi_save_record(0) && writes==4);
    assert(!wn_st.ap.ssid_len);
    enable(0);
    assert(native_wifi_provision() && generated==1);
    memset(flash,0xff,4096);
    enable(0);
    assert(native_wifi_provision() && generated==1); /* fallback to old map */
    assert(!memcmp(&original,&wn_st.ap,sizeof original));

    read_failure=true;
    enable(0);
    assert(!native_wifi_provision() && generated==1);
    read_failure=false;

    /* A machine with erased flash generates its own key. Simulate power
     * cutting between payload and header, then retry without erasing the map. */
    memset(flash,0xff,sizeof flash);
    enable(1);
    tear_after=1;
    assert(!native_wifi_provision() && generated==2);
    tear_after=-1;
    assert(native_wifi_provision() && generated==2);
    assert(memcmp(original.pmk,wn_st.ap.pmk,WN_AP_GEN_LEN));
    const struct wn_apcfg second=wn_st.ap;
    enable(1);
    assert(native_wifi_provision() && generated==2);
    assert(!memcmp(&second,&wn_st.ap,sizeof second));
    puts("Wi-Fi key persistence, fallback, write interruption and device-specific keys passed.");
    return 0;
}
