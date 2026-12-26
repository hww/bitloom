**Карта памяти SoC**

| Range | Name | Size | Access | Purpose |
| --- | --- | --- | --- | --- |
| `0x0000`–`0x1FFF` | <a id="ROM"></a>**ROM** | 8 KiB | ro | Загрузчик |
| `0x4000`–`0x5FFF` | <a id="SRAM"></a>**SRAM** | 8 KiB | rw | Данные и стек |
| `0xF000`–`0xF00F` | <a id="UART"></a>**UART** | 16 B | rw | — |
| `0xF010`–`0xF01F` | <a id="TIMER"></a>**TIMER** | 16 B | rw | — |
| `0xFFF0`–`0xFFFF` | <a id="VECTORS"></a>**VECTORS** | 16 B | ro | Векторы прерываний |
