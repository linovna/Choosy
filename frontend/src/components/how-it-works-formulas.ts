import { AS_GOOD_AS_ALWAYS } from "@choosy/shared/ranking";
import { RULES, TASTES } from "@choosy/shared/rules";

/** TeX with figures of the server in it. */
export const tex = String.raw;

/** The formulas on their own line, which the English and the French articles share. Their words are translated in `tex.tsx`. */
export const MATHS = {
  felt: tex`u = r_i - r_j + \varepsilon, \qquad \varepsilon \sim \text{Logistic}\!\left(0, \tfrac{1}{\beta}\right), \qquad \beta = \frac{\ln 10}{400}`,
  chanceToWin: tex`P(i \succ j) = \sigma\big(\beta\,(r_i - r_j)\big) = \frac{1}{1 + 10^{-(r_i - r_j)/400}}`,
  chanceBetween: tex`P(a < u < b) = \sigma\big(\beta(d - a)\big) - \sigma\big(\beta(d - b)\big)`,
  threshold: tex`\ln \tau \sim \mathcal{N}\big(\ln ${RULES.STRONG_GAP},\; ${RULES.STRONG_GAP_DOUBT}^2\big)`,
  drawMargin: tex`m = \frac{2}{\beta}\,\operatorname{artanh}(q), \qquad q = \frac{\text{draws}}{\text{answers} + ${RULES.DRAW_WEIGHT}}`,
  repeated: tex`\frac{k}{1 + (k - 1)\,\rho}`,
  information: tex`I(d) = \beta^2\, p\,(1 - p)`,
  bestError: tex`\text{error} \;\ge\; \frac{2}{\beta \sqrt{n}} \approx \frac{347}{\sqrt{n}} \text{ points}`,
  elo: tex`r_{\text{winner}} \mathrel{+}= K\,(1 - p), \qquad r_{\text{loser}} \mathrel{-}= K\,(1 - p)`,
  eloSlope: tex`\frac{\partial}{\partial r_{\text{winner}}} \ln \sigma\big(\beta(r_{\text{winner}} - r_{\text{loser}})\big) = \beta\,(1 - p)`,
  eloNoise: tex`\sqrt{\frac{K}{2\beta}} \approx 53 \text{ points for } K = 32`,
  fit: tex`\hat{\mu} = \arg\max_{\mu} \; \sum_{\text{duels}} \ln P(\text{answer} \mid \mu) \;-\; \sum_i \frac{\nu + 1}{2} \ln\!\left(1 + \frac{\mu_i^2}{\nu s^2}\right), \qquad \nu = ${RULES.TAIL_DEGREES}`,
  spread: tex`s^2 \leftarrow \frac{${RULES.SPREAD_WEIGHT} \times ${RULES.SPREAD}^2 + \sum_i w_i\,(\mu_i^2 + \sigma_i^2)}{${RULES.SPREAD_WEIGHT} + n}, \qquad w_i = \frac{\nu + 1}{\nu + \mu_i^2 / s^2}`,
  slope: tex`g = \beta\,(1 - A - B), \qquad c = \beta^2 \big[A(1-A) + B(1-B)\big]`,
  step: tex`\mu_i \leftarrow \mu_i + \frac{\sum g - h_i\,\mu_i}{\sum c + h_i}, \qquad \sigma_i^2 = \frac{1}{\sum c + h_i}`,
  toldApart: tex`|r_i - r_j| > 2\sqrt{\sigma_i^2 + \sigma_j^2}`,
  tied: tex`|r_i - r_j| \le ${RULES.TIED_WITHIN}\,\sqrt{\sigma_i^2 + \sigma_j^2}`,
  nextDuel: tex`i = \arg\min_i \frac{n_i}{f_i}, \qquad f_i \in \{1, ${RULES.FAVOURITE_BOOST}\} \qquad j = \arg\min_{j \ne i} \; |r_i - r_j| + ${RULES.MEETING_COST}\,k_{ij}`,
  drift: tex`\mu_i \sim \mathcal{N}\!\left(\mu_i^{\text{old}},\; \min\big(\sigma_i^2 + ${RULES.DRIFT}^2\,t,\; s^2\big)\right)`,
  rarity: tex`t = \frac{r_1 - m}{\sqrt{v\left(1 + \frac{1}{n-1}\right) + \sigma_1^2}}, \qquad p = P(T_{n-2} > t), \qquad \text{rarity} = 1 - (1 - p)^n`,
  friends: tex`r_{ui} = ${RULES.START_RATING} + g_i + \delta_{ui}, \qquad \delta_{ui} \sim \mathcal{N}(0, s_p^2)`,
  voice: tex`\frac{1}{\frac{1}{c} + s_p^2} \;\le\; \frac{1}{s_p^2}`,
  everyone: tex`y_{ui} = g_i + a_u + \delta_{ui} + e_{ui}, \qquad \delta_{ui} \sim \mathcal{N}(0, \tau^2), \qquad e_{ui} \sim \mathcal{N}(0, v_{ui})`,
  withoutCaution: tex`\frac{1}{v_{ui}} = \frac{1}{\sigma_{ui}^2} - h_{ui}, \qquad y_{ui} = \mu_{ui}\,\frac{v_{ui}}{\sigma_{ui}^2}`,
  consensus: tex`\omega_{ui} = \frac{1}{v_{ui} + \tau^2}, \qquad g_i = \frac{\sum_u \omega_{ui}\,(y_{ui} - a_u)}{\sum_u \omega_{ui} + h_i}`,
  score: tex`S_i = \frac{1}{n-1} \sum_{j \ne i} \sigma\big(\kappa\,\beta\,(g_i - g_j)\big), \qquad \kappa = \frac{1}{\sqrt{1 + \frac{\pi}{8}\,2\tau^2\beta^2}}`,
  popularity: tex`\text{popularity}_i = 5 + 5\,\frac{S_i - 0.5}{${AS_GOOD_AS_ALWAYS} - 0.5}, \quad \text{kept between 0 and 10}`,
  favourites: tex`K = \arg\min_{k \le ${RULES.MOST_FAVOURITES}} p_k \quad \text{if} \quad p_K < ${RULES.FAVOURITES_BELOW}`,
  opinion: tex`z_i = \frac{r_i - \bar{r}}{\sqrt{\operatorname{Var}(r) + \overline{\sigma^2}}}`,
  correlation: tex`\rho = \frac{\sum_R \sum_{i \in R} z_i z'_i}{\sum_R W_R + ${RULES.PRIOR_TRACKS}}, \qquad W_R = (n_R - 1)\,V_R\,V'_R, \qquad V_R = \frac{1}{n_R - 1}\sum_{i \in R} z_i^2`,
  compatibility: tex`C = \frac12 + \frac{\arcsin \rho}{\pi}`,
  finalChance: tex`v = \operatorname{Var}(r_{\text{others}}) + \overline{\sigma^2_{\text{others}}}, \qquad \text{chance} = 1 - (1 - p)^{\sqrt{n}}`,
};

export const TASTE = {
  product: tex`1 + z_{ui} \;\approx\; p_u \cdot q_i = \sum_{k=1}^{${TASTES.DIMENSIONS}} p_{uk}\, q_{ik}`,
  error: tex`\min_{p,\,q} \; \sum_{u,i} c_{ui}\,(y_{ui} - p_u \cdot q_i)^2 + \lambda \Big(\sum_u \lVert p_u \rVert^2 + \sum_i \lVert q_i \rVert^2\Big)`,
  solution: tex`p_u = \Big(\sum_i c_{ui}\, q_i q_i^{\top} + \lambda I\Big)^{-1} \sum_i c_{ui}\, y_{ui}\, q_i`,
  direction: tex`S S^{\top} = \operatorname{mean}_{R,\, i \in R}\, (q_i - \bar{q}_R)(q_i - \bar{q}_R)^{\top} \qquad v_u = \frac{S^{\top} p_u}{\lVert S^{\top} p_u \rVert}`,
  cosine: tex`v_u \cdot v_w = \cos \theta`,
  agreement: tex`1 - \frac{\theta}{\pi} = \frac12 + \frac{\arcsin(\cos \theta)}{\pi}`,
  closeness: tex`c_{uw} = \frac{\text{likeness}_{uw} + ${TASTES.VECTOR_TRACKS}\, e_{uw}}{\text{weight}_{uw} + ${TASTES.VECTOR_TRACKS}} \qquad e_{uw} = a + b \; v_u \cdot v_w`,
  neighbours: tex`P_{w|u} \propto e^{-d_{uw}^2 / 2\sigma_u^2} \qquad Q_{uw} \propto \frac{1}{1 + \lVert x_u - x_w \rVert^2}`,
  divergence: tex`D = \sum_{u \ne w} P_{uw} \ln \frac{P_{uw}}{Q_{uw}} \qquad \frac{\partial D}{\partial x_u} = 4 \sum_w \frac{(P_{uw} - Q_{uw})\,(x_u - x_w)}{1 + \lVert x_u - x_w \rVert^2}`,
  company: tex`\text{company}(u) = \operatorname{mean}_{w \ne u}\, \big[\, v_u \cdot v_w > c \,\big]`,
};
