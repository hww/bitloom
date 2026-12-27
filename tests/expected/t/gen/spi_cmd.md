**SPI: команда**

| Offset | Field | Size | Value | Description |
| --- | --- | --- | --- | --- |
| `0` | <a id="SOF"></a>**SOF** | 8 bit | 0xA5 | — |
| `1` | <a id="CMD"></a>**CMD** | 8 bit | — | [`spi_cmds`](spi_cmds.md) |
| `2` | <a id="LEN"></a>**LEN** | 16 bit | — | Длина данных |
| `4` | <a id="DATA"></a>**DATA** | LEN bytes | — | — |
| `4+LEN` | <a id="CRC"></a>**CRC** | 8 bit | — | CRC-8 covers CMD, LEN, DATA |
