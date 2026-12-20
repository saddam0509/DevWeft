# Hardware Fallback Guide for Students

## Overview
Not all student laptops and desktops have sufficient RAM or GPU VRAM to run large local models (such as Ollama or LM Studio models requiring 8GB+ VRAM). DevWeft automatically analyzes your device resources and suggests the most appropriate execution path.

## Resource-Based Routing Policy
1. **Cloud Free Providers First:** By default, DevWeft prioritizes lightweight free cloud providers and gateways (`opencode`, `omniroute`, `dsh`, free tier APIs) which consume minimal local RAM and CPU.
2. **Local Fallback (Ollama / LM Studio):** Local execution is recommended only if free RAM exceeds 4GB and sufficient VRAM or CPU cores are available.
3. **Limited Hardware Mode:** If system resources are constrained, DevWeft automatically suggests cloud-based free endpoints to prevent performance slowdowns or crashes.
