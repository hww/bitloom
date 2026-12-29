# Все сущности

Ссылки: [`uart_ctrl`](gen/uart_ctrl.md), [`MODE`](gen/uart_ctrl.md#MODE), [`LEN`](gen/spi_cmd.md#LEN); константа 256.

**Таблица 1 — Constants**

| Name | Value | Description |
| --- | --- | --- |
| <a id="PAGE_SIZE"></a>**PAGE_SIZE** | 256 | — |
| <a id="BOOT_ADDR"></a>**BOOT_ADDR** | 0 | — |


![Instruction formats](gen/t_encoding.svg)

*Рис. 1 — Instruction formats*

**Таблица 2 — Instruction formats**

| Format | Selector | Description |
| --- | --- | --- |
| <a id="alu"></a>**alu** | `OPC=0` | — |
| <a id="jmp"></a>**jmp** | `OPC=1` | — |

**alu** (`OPC=0`)

| Field | Bits | Width | Fixed | Description |
| --- | --- | --- | --- | --- |
| <a id="OPC"></a>**OPC** | [15:14] | 2 | 00b | Format selector |
| <a id="RD"></a>**RD** | [13:10] | 4 | — | — |
| <a id="IMM"></a>**IMM** | [9:0] | 10 | — | Immediate |

**jmp** (`OPC=1`)

| Field | Bits | Width | Fixed | Description |
| --- | --- | --- | --- | --- |
| <a id="OPC"></a>**OPC** | [15:14] | 2 | 01b | Format selector |
| <a id="ADDR"></a>**ADDR** | [13:0] | 14 | — | — |


![Write cycle](gen/t_timing.svg)

*Рис. 2 — Write cycle*

![Controller FSM](gen/t_fsm.svg)

*Рис. 3 — Controller FSM*

**Таблица 3 — Controller FSM**

| State | Output | Description |
| --- | --- | --- |
| <a id="IDLE"></a>**IDLE** (initial) | busy=0 | — |
| <a id="RUN"></a>**RUN** | busy=1 | — |
| <a id="DONE"></a>**DONE** | — | — |

| From | To | Condition | Action |
| --- | --- | --- | --- |
| IDLE | RUN | start | load |
| RUN | RUN | !last | — |
| RUN | DONE | last | — |
| DONE | IDLE | — | — |


![J1 — разъём (вид сверху)](gen/t_connector.svg)

*Рис. 4 — J1 — разъём (вид сверху)*

**Таблица 4 — J1 — разъём (вид сверху)**

*header, 2 row(s) × 10, pitch 2.54 mm, numbering zigzag, pin 1 at top-left, key: notch on the bottom side, drawn rotated 0°*

| Pin | Signal | Dir | Group | Description |
| --- | --- | --- | --- | --- |
| 1 | <a id="CLK"></a>**CLK** | in | system | — |
| 2 | <a id="RST_N"></a>**RST_N** | in | system | Сброс |
| 3 | <a id="A_0_"></a>**A[0]** | in | bus | Адрес регистра |
| 4 | <a id="A_1_"></a>**A[1]** | in | bus | Адрес регистра |
| 5 | <a id="A_2_"></a>**A[2]** | in | bus | Адрес регистра |
| 6 | <a id="A_3_"></a>**A[3]** | in | bus | Адрес регистра |
| 7 | <a id="D_0_"></a>**D[0]** | inout | bus | Шина данных |
| 8 | <a id="D_1_"></a>**D[1]** | inout | bus | Шина данных |
| 9 | <a id="D_2_"></a>**D[2]** | inout | bus | Шина данных |
| 10 | <a id="D_3_"></a>**D[3]** | inout | bus | Шина данных |
| 11 | <a id="D_4_"></a>**D[4]** | inout | bus | Шина данных |
| 12 | <a id="D_5_"></a>**D[5]** | inout | bus | Шина данных |
| 13 | <a id="D_6_"></a>**D[6]** | inout | bus | Шина данных |
| 14 | <a id="D_7_"></a>**D[7]** | inout | bus | Шина данных |
| 15 | <a id="WE"></a>**WE** | in | bus | Запись |
| 16 | <a id="TX"></a>**TX** | out | line | — |
| 17 | <a id="RX"></a>**RX** | in | line | — |
| 18 | <a id="IRQ"></a>**IRQ** | out | — | Прерывание |
| 19 | <a id="VCC"></a>**VCC** | power | power | — |
| 20 | <a id="GND"></a>**GND** | gnd | power | — |


**Таблица 5 — Команды SPI**

| Value | Name |
| --- | --- |
| 1 | <a id="LOAD"></a>**LOAD** |
| 2 | <a id="STATUS"></a>**STATUS** |


![Флаги ответа](gen/spi_flags.svg)

*Рис. 5 — Флаги ответа*

**Таблица 6 — Флаги ответа**

| Field | Bits | Width | Description |
| --- | --- | --- | --- |
| <a id="RSV"></a>**RSV** | [7:2] | 6 | Reserved |
| <a id="ERR"></a>**ERR** | [1] | 1 | — |
| <a id="BUSY"></a>**BUSY** | [0] | 1 | — |


![SPI: команда](gen/spi_cmd.svg)

*Рис. 6 — SPI: команда*

**Таблица 7 — SPI: команда**

| Offset | Field | Size | Value | Description |
| --- | --- | --- | --- | --- |
| `0` | <a id="SOF"></a>**SOF** | 8 bit | 0xA5 | — |
| `1` | <a id="CMD"></a>**CMD** | 8 bit | — | [`spi_cmds`](gen/spi_cmds.md) |
| `2` | <a id="LEN"></a>**LEN** | 16 bit | — | Длина данных |
| `4` | <a id="DATA"></a>**DATA** | LEN bytes | — | — |
| `4+LEN` | <a id="CRC"></a>**CRC** | 8 bit | — | CRC-8 covers CMD, LEN, DATA |


![SPI: ответ](gen/spi_status.svg)

*Рис. 7 — SPI: ответ*

**Таблица 8 — SPI: ответ**

| Offset | Field | Size | Value | Description |
| --- | --- | --- | --- | --- |
| `0` | <a id="SOF"></a>**SOF** | 8 bit | 0x5A | — |
| `1` | <a id="FLAGS"></a>**FLAGS** | 8 bit | — | [`spi_flags`](gen/spi_flags.md) |
| `2` | <a id="COUNT"></a>**COUNT** | 16 bit | — | Принято байт |


![Загрузка блока](gen/spi_load.svg)

*Рис. 8 — Загрузка блока*

**Таблица 9 — Загрузка блока**

| # | From | To | Message | When | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | CPU | AMEB slot | LOAD ([`spi_cmd`](gen/spi_cmd.md)) | — | — |
| 2 | CPU | AMEB slot | STATUS? | loop: BUSY = 1 | — |
| 3 | AMEB slot | CPU | [`spi_status`](gen/spi_status.md) | loop: BUSY = 1 | — |
| 4 | CPU | CPU | блок принят | alt: ERR = 0 | — |
| 5 | CPU | AMEB slot | повтор ([`spi_cmd`](gen/spi_cmd.md)) | else: not (ERR = 0) | (lost) |


**Таблица 10 — Режимы UART**

| Value | Name |
| --- | --- |
| 0 | <a id="8N1"></a>**8N1** |
| 1 | <a id="8E1"></a>**8E1** |
| 2 | <a id="8O1"></a>**8O1** |
| 3 | <a id="7E1"></a>**7E1** |


![UART_CTRL · 16 бит](gen/uart_ctrl.svg)

*Рис. 9 — UART_CTRL · 16 бит*

**Таблица 11 — UART_CTRL · 16 бит**

| Field | Bits | Width | Access | Reset | Description |
| --- | --- | --- | --- | --- | --- |
| <a id="DIV"></a>**DIV** | [15:8] | 8 | rw | 0x1B | Делитель частоты |
| <a id="RSV"></a>**RSV** | [7:5] | 3 | — | — | Reserved |
| <a id="TXI"></a>**TXI** | [4] | 1 | w1c | 0 | Флаг конца передачи |
| <a id="IRQE"></a>**IRQE** | [3] | 1 | rw | 0 | Разрешить прерывание |
| <a id="MODE"></a>**MODE** | [2:1] | 2 | rw | 0x0 | Формат кадра [`uart_modes`](gen/uart_modes.md) |
| <a id="EN"></a>**EN** | [0] | 1 | rw | 0 | Включить |


![UART_CTRL при старте (EN=1, MODE=8N1)](gen/uart_ctrl_boot.svg)

*Рис. 10 — UART_CTRL при старте (EN=1, MODE=8N1)*

**Таблица 12 — UART_CTRL при старте (EN=1, MODE=8N1)**

| Field | Bits | Width | Access | Reset | Fixed | Description |
| --- | --- | --- | --- | --- | --- | --- |
| <a id="DIV"></a>**DIV** | [15:8] | 8 | rw | 0x1B | — | Делитель частоты |
| <a id="RSV"></a>**RSV** | [7:5] | 3 | — | — | — | Reserved |
| <a id="TXI"></a>**TXI** | [4] | 1 | w1c | 0 | — | Флаг конца передачи |
| <a id="IRQE"></a>**IRQE** | [3] | 1 | rw | 0 | — | Разрешить прерывание |
| <a id="MODE"></a>**MODE** | [2:1] | 2 | rw | 0x0 | 00b | Формат кадра [`uart_modes`](gen/uart_modes.md) |
| <a id="EN"></a>**EN** | [0] | 1 | rw | 0 | 1 | Включить |


![TIMER · 64 бита](gen/timer64.svg)

*Рис. 11 — TIMER · 64 бита*

**Таблица 13 — TIMER · 64 бита**

| Field | Bits | Width | Access | Description |
| --- | --- | --- | --- | --- |
| <a id="COUNT_HI"></a>**COUNT_HI** | [63:32] | 32 | ro | Старшее слово |
| <a id="COUNT_LO"></a>**COUNT_LO** | [31:0] | 32 | ro | Младшее слово |


![Регистры UART](gen/uart.svg)

*Рис. 12 — Регистры UART*

**Таблица 14 — Регистры UART**

| Offset | Name | Access | Reset | Description |
| --- | --- | --- | --- | --- |
| `0x00` | <a id="DATA"></a>**DATA** | rw | — | Данные |
| `0x04` | <a id="STATUS"></a>**STATUS** | ro | 0x0001 | Статус |
| `0x08` | <a id="CTRL"></a>**CTRL** | rw | — | Управление |
| `0x0C` | <a id="BAUD"></a>**BAUD** | rw | 0x01B2 | Делитель скорости |

**DATA** (`0x00`)

| Field | Bits | Width | Description |
| --- | --- | --- | --- |
| <a id="RSV"></a>**RSV** | [15:8] | 8 | Reserved |
| <a id="D"></a>**D** | [7:0] | 8 | — |

**STATUS** (`0x04`)

| Field | Bits | Width | Description |
| --- | --- | --- | --- |
| <a id="RSV"></a>**RSV** | [15:3] | 13 | Reserved |
| <a id="OVR"></a>**OVR** | [2] | 1 | — |
| <a id="RXF"></a>**RXF** | [1] | 1 | — |
| <a id="TXE"></a>**TXE** | [0] | 1 | — |

**CTRL** (`0x08`)

| Field | Bits | Width | Access | Reset | Description |
| --- | --- | --- | --- | --- | --- |
| <a id="DIV"></a>**DIV** | [15:8] | 8 | rw | 0x1B | Делитель частоты |
| <a id="RSV"></a>**RSV** | [7:5] | 3 | — | — | Reserved |
| <a id="TXI"></a>**TXI** | [4] | 1 | w1c | 0 | Флаг конца передачи |
| <a id="IRQE"></a>**IRQE** | [3] | 1 | rw | 0 | Разрешить прерывание |
| <a id="MODE"></a>**MODE** | [2:1] | 2 | rw | 0x0 | Формат кадра [`uart_modes`](gen/uart_modes.md) |
| <a id="EN"></a>**EN** | [0] | 1 | rw | 0 | Включить |


![Карта памяти SoC](gen/soc_map.svg)

*Рис. 13 — Карта памяти SoC*

**Таблица 15 — Карта памяти SoC**

| Range | Name | Size | Access | Purpose |
| --- | --- | --- | --- | --- |
| `0x0000`–`0x1FFF` | <a id="ROM"></a>**ROM** | 8 KiB | ro | Загрузчик |
| `0x4000`–`0x5FFF` | <a id="SRAM"></a>**SRAM** | 8 KiB | rw | Данные и стек |
| `0xF000`–`0xF00F` | <a id="UART"></a>**UART** | 16 B | rw | — |
| `0xF010`–`0xF01F` | <a id="TIMER"></a>**TIMER** | 16 B | rw | — |
| `0xFFF0`–`0xFFFF` | <a id="VECTORS"></a>**VECTORS** | 16 B | ro | Векторы прерываний |


![Выводы UART-блока](gen/uart_pins.svg)

*Рис. 14 — Выводы UART-блока*

**Таблица 16 — Выводы UART-блока**

| Name | Pin | Dir | Width | Group | Description |
| --- | --- | --- | --- | --- | --- |
| <a id="CLK"></a>**CLK** | 1 | in | 1 | system | — |
| <a id="RST_N"></a>**~RST_N** | 2 | in | 1 | system | Сброс |
| <a id="A"></a>**A** | 3-6 | in | 4 | bus | Адрес регистра |
| <a id="D"></a>**D** | 7-14 | inout | 8 | bus | Шина данных |
| <a id="WE"></a>**WE** | 15 | in | 1 | bus | Запись |
| <a id="TX"></a>**TX** | 16 | out | 1 | line | — |
| <a id="RX"></a>**RX** | 17 | in | 1 | line | — |
| <a id="IRQ"></a>**IRQ** | 18 | out | 1 | — | Прерывание |
| <a id="VCC"></a>**VCC** | 19 | power | 1 | power | — |
| <a id="GND"></a>**GND** | 20 | gnd | 1 | power | — |


![рисунок](gen/uart.svg)

*Рис. 15 — Регистры UART*

Буквально: `{{auto:x}}`

Включённый фрагмент: [`IDLE`](gen/t_fsm.md#IDLE)

