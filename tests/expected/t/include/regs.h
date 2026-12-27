/* Создано bitloom из regs.yaml. Не править руками. */
#ifndef BITLOOM_REGS_H
#define BITLOOM_REGS_H

/* uart_modes (enum): Режимы UART */
#define UART_MODES_8N1                       0u
#define UART_MODES_8E1                       1u
#define UART_MODES_8O1                       2u
#define UART_MODES_7E1                       3u

/* uart_ctrl (bitfield): UART_CTRL · 16 бит */
#define UART_CTRL_EN_SHIFT                   0  /* Включить */
#define UART_CTRL_EN_MASK                    0x0001u
#define UART_CTRL_MODE_SHIFT                 1  /* Формат кадра */
#define UART_CTRL_MODE_MASK                  0x0006u
#define UART_CTRL_MODE_8N1                   0x0000u
#define UART_CTRL_MODE_8E1                   0x0002u
#define UART_CTRL_MODE_8O1                   0x0004u
#define UART_CTRL_MODE_7E1                   0x0006u
#define UART_CTRL_IRQE_SHIFT                 3  /* Разрешить прерывание */
#define UART_CTRL_IRQE_MASK                  0x0008u
#define UART_CTRL_TXI_SHIFT                  4  /* Флаг конца передачи */
#define UART_CTRL_TXI_MASK                   0x0010u
#define UART_CTRL_DIV_SHIFT                  8  /* Делитель частоты */
#define UART_CTRL_DIV_MASK                   0xFF00u

/* uart_ctrl_boot (bitfield): UART_CTRL при старте (EN=1, MODE=8N1) */
#define UART_CTRL_BOOT_EN_SHIFT              0  /* Включить */
#define UART_CTRL_BOOT_EN_MASK               0x0001u
#define UART_CTRL_BOOT_EN_FIXED              0x0001u
#define UART_CTRL_BOOT_MODE_SHIFT            1  /* Формат кадра */
#define UART_CTRL_BOOT_MODE_MASK             0x0006u
#define UART_CTRL_BOOT_MODE_FIXED            0x0000u
#define UART_CTRL_BOOT_MODE_8N1              0x0000u
#define UART_CTRL_BOOT_MODE_8E1              0x0002u
#define UART_CTRL_BOOT_MODE_8O1              0x0004u
#define UART_CTRL_BOOT_MODE_7E1              0x0006u
#define UART_CTRL_BOOT_IRQE_SHIFT            3  /* Разрешить прерывание */
#define UART_CTRL_BOOT_IRQE_MASK             0x0008u
#define UART_CTRL_BOOT_TXI_SHIFT             4  /* Флаг конца передачи */
#define UART_CTRL_BOOT_TXI_MASK              0x0010u
#define UART_CTRL_BOOT_DIV_SHIFT             8  /* Делитель частоты */
#define UART_CTRL_BOOT_DIV_MASK              0xFF00u

/* timer64 (bitfield): TIMER · 64 бита */
#define TIMER64_COUNT_LO_WORD                0
#define TIMER64_COUNT_LO_SHIFT               0  /* Младшее слово */
#define TIMER64_COUNT_LO_MASK                0xFFFFFFFFul
#define TIMER64_COUNT_HI_WORD                1
#define TIMER64_COUNT_HI_SHIFT               0  /* Старшее слово */
#define TIMER64_COUNT_HI_MASK                0xFFFFFFFFul

/* uart (regmap): Регистры UART */
#define UART_DATA_OFFSET                     0x00u  /* Данные */
#define UART_DATA_D_SHIFT                    0
#define UART_DATA_D_MASK                     0x00FFu
#define UART_STATUS_OFFSET                   0x04u  /* Статус */
#define UART_STATUS_TXE_SHIFT                0
#define UART_STATUS_TXE_MASK                 0x0001u
#define UART_STATUS_RXF_SHIFT                1
#define UART_STATUS_RXF_MASK                 0x0002u
#define UART_STATUS_OVR_SHIFT                2
#define UART_STATUS_OVR_MASK                 0x0004u
#define UART_CTRL_OFFSET                     0x08u  /* Управление */
/* CTRL: поля см. UART_CTRL_* */
#define UART_BAUD_OFFSET                     0x0Cu  /* Делитель скорости */

/* soc_map (memmap): Карта памяти SoC */
#define SOC_MAP_ROM_BASE                     0x0000u  /* Загрузчик */
#define SOC_MAP_ROM_END                      0x1FFFu
#define SOC_MAP_ROM_SIZE                     0x2000u
#define SOC_MAP_SRAM_BASE                    0x4000u  /* Данные и стек */
#define SOC_MAP_SRAM_END                     0x5FFFu
#define SOC_MAP_SRAM_SIZE                    0x2000u
#define SOC_MAP_UART_BASE                    0xF000u
#define SOC_MAP_UART_END                     0xF00Fu
#define SOC_MAP_UART_SIZE                    0x0010u
#define SOC_MAP_TIMER_BASE                   0xF010u
#define SOC_MAP_TIMER_END                    0xF01Fu
#define SOC_MAP_TIMER_SIZE                   0x0010u
#define SOC_MAP_VECTORS_BASE                 0xFFF0u  /* Векторы прерываний */
#define SOC_MAP_VECTORS_END                  0xFFFFu
#define SOC_MAP_VECTORS_SIZE                 0x0010u

/* uart_pins (pins): Выводы UART-блока */
/* этот вид в C не экспортируется */

#endif
