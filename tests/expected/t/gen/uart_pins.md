**Выводы UART-блока**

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
