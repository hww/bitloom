**PCIe x1 — сигналы**

| Name | Pin | Dir | Width | Group | Description |
| --- | --- | --- | --- | --- | --- |
| <a id="_12V"></a>**+12V** | B1,B2,A2,A3 | power | 1 | power | Питание 12 В |
| <a id="_3.3V"></a>**+3.3V** | B8,A9,A10 | power | 1 | power | Питание 3.3 В |
| <a id="3.3Vaux"></a>**3.3Vaux** | B10 | power | 1 | power | Дежурное питание 3.3 В |
| <a id="GND"></a>**GND** | B4,B7,B13,B16,B18,A4,A12,A15,A18 | gnd | 1 | power | — |
| <a id="SMCLK"></a>**SMCLK** | B5 | in | 1 | sideband | SMBus: такт |
| <a id="SMDAT"></a>**SMDAT** | B6 | inout | 1 | sideband | SMBus: данные |
| <a id="TRST_N"></a>**~TRST_N** | B9 | in | 1 | jtag | — |
| <a id="WAKE_N"></a>**~WAKE_N** | B11 | out | 1 | sideband | Пробуждение |
| <a id="PRSNT1_N"></a>**~PRSNT1_N** | A1 | in | 1 | sideband | Присутствие карты |
| <a id="PRSNT2_N"></a>**~PRSNT2_N** | B17 | in | 1 | sideband | Присутствие карты (x1) |
| <a id="TCK"></a>**TCK** | A5 | in | 1 | jtag | — |
| <a id="TDI"></a>**TDI** | A6 | in | 1 | jtag | — |
| <a id="TDO"></a>**TDO** | A7 | out | 1 | jtag | — |
| <a id="TMS"></a>**TMS** | A8 | in | 1 | jtag | — |
| <a id="PERST_N"></a>**~PERST_N** | A11 | in | 1 | sideband | Сброс |
| <a id="REFCLK_P"></a>**REFCLK_P** | A13 | in | 1 | lane | Опорная частота 100 МГц, + |
| <a id="REFCLK_N"></a>**REFCLK_N** | A14 | in | 1 | lane | Опорная частота 100 МГц, − |
| <a id="PETp0"></a>**PETp0** | B14 | out | 1 | lane | Линия 0: передача (+) |
| <a id="PETn0"></a>**PETn0** | B15 | out | 1 | lane | Линия 0: передача (−) |
| <a id="PERp0"></a>**PERp0** | A16 | in | 1 | lane | Линия 0: приём (+) |
| <a id="PERn0"></a>**PERn0** | A17 | in | 1 | lane | Линия 0: приём (−) |
| <a id="RSVD"></a>**RSVD** | B3,B12 | nc | 1 | reserved | Зарезервировано |
