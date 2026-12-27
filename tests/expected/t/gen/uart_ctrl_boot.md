**UART_CTRL при старте (EN=1, MODE=8N1)**

| Field | Bits | Width | Access | Reset | Fixed | Description |
| --- | --- | --- | --- | --- | --- | --- |
| <a id="DIV"></a>**DIV** | [15:8] | 8 | rw | 0x1B | — | Делитель частоты |
| <a id="RSV"></a>**RSV** | [7:5] | 3 | — | — | — | Reserved |
| <a id="TXI"></a>**TXI** | [4] | 1 | w1c | 0 | — | Флаг конца передачи |
| <a id="IRQE"></a>**IRQE** | [3] | 1 | rw | 0 | — | Разрешить прерывание |
| <a id="MODE"></a>**MODE** | [2:1] | 2 | rw | 0x0 | 00b | Формат кадра [`uart_modes`](uart_modes.md) |
| <a id="EN"></a>**EN** | [0] | 1 | rw | 0 | 1 | Включить |
