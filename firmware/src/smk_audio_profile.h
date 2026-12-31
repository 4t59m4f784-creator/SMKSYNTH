/* SPDX-License-Identifier: GPL-3.0-only */
#pragma once
enum { DP_CTRL,DP_ANALOG,DP_SUPER,DP_DRUM,DP_COPY,DP_WAIT,DP_FX,DP_MIX,DP_IO,DP_NEST,DP_N };
#define dp_begin(s) ((void)sizeof(s))
#define dp_end(s) ((void)sizeof(s))
#define dp_window_tick(run) ((void)0)
