# 9. Math Expressions

If an acknowledgment (`"+"` or response) is lost in transit, the initiator will retransmit the request with the same `ID`. To guarantee **idempotency** (preventing double execution of commands):

* **Window Size Invariant:** To prevent sequence wrap-around ambiguity within the 7-bit (`128`-value) space, the deduplication window size $W$ must strictly satisfy:

  $$
  W < \frac{128}{2} \quad (W < 64)
  $$

  A default window size of **$W = 16$** leaves a safe margin of `112` sequence steps before any `ID` can be reused.
* **Responder Reply Cache (MCU side):** Maintains a circular buffer of the last $W$ processed requests (`0x00–0x7F`). If an incoming `ID` matches an active entry in the window, the responder **does not re-execute** the command; it simply retransmits the cached response payload.
* **Sequence Window Filter (Host side):** Tracks `nextExpectedSeq` (`1..127`) for incoming MCU-initiated frames (`0x81–0xFF`) using signed modulo-128 arithmetic (`seq = id - 0x80`):

  $$
  \Delta = (\text{seq} - \text{nextExpectedSeq} + 64) \bmod 128 - 64
  $$

  * $\Delta = 0$: New valid packet. Send `"+"` ACK, advance `nextExpectedSeq` (wrapping `127 -> 1`), and dispatch payload.
  * $-W \le \Delta < 0$: Recent duplicate (previous ACK was lost). Re-send `"+"` ACK, do **not** dispatch payload again.
  * $\Delta > 0$ or $\Delta < -W$: Out-of-window / stale packet. Ignore.

---

## 9.1 Timing, Bandwidth & Bit-Error Probability

* **Round-Trip Serialization Latency (`8N1`):** For transmit length $L_{\text{tx}}$ and receive length $L_{\text{rx}}$ at baud rate $R_{\text{baud}}$:

  $$
  T_{\text{wait}} = \frac{(L_{\text{tx}} + L_{\text{rx}}) \times 10}{R_{\text{baud}}} + T_{\text{proc}}
  $$

* **Undetected Frame Error Probability (CRC-32):** Given bit error rate $\text{BER} = p$ and frame length $N$ bits, the probability of $k$ bit flips follows a binomial distribution, while the residual undetected error rate is bounded by:

  $$
  P_{\text{undetected}} \le \sum_{k=d_{\min}}^{N} \binom{N}{k} p^k (1 - p)^{N - k} \approx 2^{-32} \approx 2.33 \times 10^{-10}
  $$

---

## 9.2 Signal Processing & Fixed-Point Arithmetic

* **Q12.4 Fixed-Point Conversion:** Mapping a floating-point coordinate $x \in \mathbb{R}$ to a 16-bit signed integer with 4 fractional bits:

  $$
  x_{\text{Q12.4}} = \left\lfloor x \cdot 2^4 + 0.5 \right\rfloor, \quad x \in [-2048.0,\, 2047.9375]
  $$

* **Discrete Fourier Transform (DFT):**

  $$
  X[k] = \sum_{n=0}^{N-1} x[n] \cdot e^{-i \frac{2\pi}{N} k n}, \quad k = 0, 1, \dots, N-1
  $$

* **Continuous Convolution & RC Low-Pass Cutoff:**

  $$
  (f * g)(t) = \int_{-\infty}^{\infty} f(\tau)\, g(t - \tau)\, d\tau, \qquad f_c = \frac{1}{2\pi R C}
  $$

---

## 9.3 Matrices, Vectors & Piecewise Functions

* **2D Affine Transformation Matrix:**

  $$
  \begin{bmatrix} x' \\ y' \\ 1 \end{bmatrix} =
  \begin{bmatrix}
    \cos\theta & -\sin\theta & t_x \\
    \sin\theta &  \cos\theta & t_y \\
    0          &  0          & 1
  \end{bmatrix}
  \begin{bmatrix} x \\ y \\ 1 \end{bmatrix}
  $$

* **Euclidean Norm & Dot Product:** For $\vec{a}, \vec{b} \in \mathbb{R}^3$, $\vec{a} \cdot \vec{b} = \sum_{i=1}^{3} a_i b_i$ and $\|\vec{a}\|_2 = \sqrt{a_1^2 + a_2^2 + a_3^2}$.

* **Piecewise State Function:**

  $$
  \text{status}(\Delta) =
  \begin{cases}
    \text{ACCEPT}, & \text{if } \Delta = 0 \\
    \text{DUPLICATE}, & \text{if } -W \le \Delta < 0 \\
    \text{DROP}, & \text{otherwise}
  \end{cases}
  $$
