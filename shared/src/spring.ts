export type Spring = { value: number; target: number; speed: number };

/** One step of a damped spring. Returns whether it still moves by more than `near`, the distance nobody sees. */
export function stepSpring(spring: Spring, stiffness: number, damping: number, dt: number, near = 0.0005): boolean {
  spring.speed += (stiffness * (spring.target - spring.value) - damping * spring.speed) * dt;
  spring.value += spring.speed * dt;
  if (Math.abs(spring.target - spring.value) > near || Math.abs(spring.speed) > near * 10) return true;
  spring.value = spring.target;
  spring.speed = 0;
  return false;
}
