/* Создано bitloom из protocol.yaml. Не править руками. */
#ifndef BITLOOM_PROTOCOL_H
#define BITLOOM_PROTOCOL_H

/* spi_cmds (enum): Команды SPI */
#define SPI_CMDS_LOAD                        1u
#define SPI_CMDS_STATUS                      2u

/* spi_flags (bitfield): Флаги ответа */
#define SPI_FLAGS_BUSY_SHIFT                 0
#define SPI_FLAGS_BUSY_MASK                  0x01u
#define SPI_FLAGS_ERR_SHIFT                  1
#define SPI_FLAGS_ERR_MASK                   0x02u

/* spi_cmd (packet): SPI: команда */
#define SPI_CMD_SOF_OFFSET                   0u
#define SPI_CMD_SOF_SIZE                     1u
#define SPI_CMD_SOF_VALUE                    0xA5u
#define SPI_CMD_CMD_OFFSET                   1u
#define SPI_CMD_CMD_SIZE                     1u
#define SPI_CMD_LEN_OFFSET                   2u  /* Длина данных */
#define SPI_CMD_LEN_SIZE                     2u
#define SPI_CMD_DATA_OFFSET                  4u
#define SPI_CMD_CRC_OFFSET(len)              (4u + (len))
#define SPI_CMD_CRC_SIZE                     1u
/* порядок байт: старший первым */

/* spi_status (packet): SPI: ответ */
#define SPI_STATUS_SOF_OFFSET                0u
#define SPI_STATUS_SOF_SIZE                  1u
#define SPI_STATUS_SOF_VALUE                 0x5Au
#define SPI_STATUS_FLAGS_OFFSET              1u
#define SPI_STATUS_FLAGS_SIZE                1u
#define SPI_STATUS_COUNT_OFFSET              2u  /* Принято байт */
#define SPI_STATUS_COUNT_SIZE                2u
#define SPI_STATUS_SIZE                      4u
/* порядок байт: старший первым */

/* spi_load (sequence): Загрузка блока */
/* этот вид в C не экспортируется */

#endif
