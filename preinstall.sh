#!/bin/bash
sudo apt install pandoc
pip install playwright --break-system-packages
python3 -m playwright install --with-deps chromium