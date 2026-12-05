/* SPDX-License-Identifier: GPL-3.0-only */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../firmware/src/smk_wireless_midi.h"

typedef struct {
    SmkRadioReceive receive[2];
    void *receiver[2];
    unsigned sent, consumed, closed;
    bool data_open_fails, udp_blocked, ble_blocked;
    uint8_t data[32];
    SmkMidiPacket last;
} FakeRadio;

static bool open_port(void *context,uint16_t port,SmkRadioReceive receive,void *receiver)
{
    FakeRadio *fake=context;
    unsigned i=port-SMK_RTP_BASE_PORT;
    if (i && fake->data_open_fails) return false;
    fake->receive[i]=receive;
    fake->receiver[i]=receiver;
    return true;
}

static void close_port(void *context,uint16_t port)
{
    FakeRadio *fake=context;
    fake->receive[port-SMK_RTP_BASE_PORT]=NULL;
    fake->closed++;
}

static bool udp(void *context,uint16_t port,SmkRtpPeer peer,const uint8_t *packet,size_t size)
{
    FakeRadio *fake=context;
    assert(peer.address==0x7f000001);
    if (fake->udp_blocked) return false;
    if (port==SMK_RTP_BASE_PORT+1 && size<=sizeof fake->data) {
        memcpy(fake->data,packet,size);
        fake->sent++;
    }
    return true;
}

static bool ble(void *context,SmkMidiPacket packet)
{
    FakeRadio *fake=context;
    if (fake->ble_blocked) return false;
    fake->consumed++;
    fake->last=packet;
    return true;
}

int main(void)
{
    const uint8_t invite[]={255,255,'I','N',0,0,0,2,0,0,0,7,0,0,0,42};
    FakeRadio fake={.data_open_fails=true};
    const SmkRadioTransport transport={open_port,close_port,udp,ble,&fake};
    SmkWirelessMidi output;
    smk_wireless_init(&output,transport,99);
    assert(!smk_wireless_wifi(&output,true) && !fake.receive[0] && fake.closed==1);
    fake.data_open_fails=false;
    assert(smk_wireless_wifi(&output,true));
    for (unsigned i=0;i<2;i++)
        fake.receive[i](fake.receiver[i],0x7f000001,40080+i,invite,sizeof invite);
    assert(output.rtp.connected);
    smk_wireless_ble(&output,true);
    const unsigned baseline=fake.sent;
    smk_wireless_controller_event(&output,(SmkMidiPacket){0x93,61,100});
    smk_wireless_poll(&output,10);
    assert(fake.sent==baseline+1 && fake.consumed==1 && fake.data[13]==0x93 &&
           fake.data[14]==61 && fake.data[15]==100);
    fake.ble_blocked=true;
    for (unsigned i=0;i<96;i++) {
        smk_wireless_controller_event(&output,(SmkMidiPacket){0xb3,10,i});
        smk_wireless_poll(&output,11+i);
    }
    smk_wireless_controller_event(&output,(SmkMidiPacket){0x83,61,0});
    smk_wireless_poll(&output,110);
    assert(fake.sent==baseline+98 && fake.data[13]==0x83);
    assert(output.bluetooth.count==SMK_RADIO_QUEUE-7u && fake.consumed==1);
    fake.ble_blocked=false;
    fake.udp_blocked=true;
    smk_wireless_ble(&output,false);
    smk_wireless_ble(&output,true);
    const uint16_t seq=output.rtp.sequence;
    smk_wireless_controller_event(&output,(SmkMidiPacket){0x90,60,97});
    smk_wireless_poll(&output,111);
    assert(output.rtp.sequence==seq && output.network.count==1 && fake.consumed==2);
    assert(fake.last.status==0x90 && fake.last.first==60);
    fake.udp_blocked=false;
    smk_wireless_poll(&output,112);
    assert(output.rtp.sequence==(uint16_t)(seq+1) && !output.network.count);
    assert(smk_wireless_wifi(&output,false) && !output.rtp.connected && fake.closed==3);
    assert(!output.network.count && !fake.receive[0] && !fake.receive[1]);
    for (unsigned i=0;i<SMK_RADIO_QUEUE;i++)
        smk_midi_queue_push(&output.bluetooth,(SmkMidiPacket){0x80,i,0});
    smk_midi_queue_push(&output.bluetooth,(SmkMidiPacket){0x80,66,0});
    assert(output.bluetooth.reset_channels==1u && !output.bluetooth.count);
    const unsigned prior=fake.consumed;
    smk_wireless_poll(&output,113);
    assert(fake.consumed==prior+5 && fake.last.status==0xe0 && fake.last.second==64);
    puts("PASS: independent BLE/RTP queues, rollback, retries, release reserve, isolated panic and teardown.");
}
