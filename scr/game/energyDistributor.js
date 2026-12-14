/**
 * Dual-System Energy Distributor.
 * Distributes a limited configurable energy supply between Assembly A and Assembly B.
 * Increasing one system's power directly reduces the other system's available power.
 */
export class EnergyDistributor {
  constructor({
    totalSupply = 100,
    minPerSystem = 20,
    maxPerSystem = 80,
    initialAllocationA = 65,
  } = {}) {
    this.totalSupply = totalSupply;
    this.minPerSystem = minPerSystem;
    this.maxPerSystem = maxPerSystem;
    this.allocationA = initialAllocationA;
    this.allocationB = totalSupply - initialAllocationA;
    this.setAllocationA(initialAllocationA);
  }

  reset(initialAllocationA = 65) {
    this.setAllocationA(initialAllocationA);
  }

  setAllocationA(val) {
    const clamped = Math.max(
      this.minPerSystem,
      Math.min(this.maxPerSystem, Math.round(val))
    );
    this.allocationA = clamped;
    this.allocationB = this.totalSupply - clamped;
    return this.getSnapshot();
  }

  shiftToA(delta = 5) {
    return this.setAllocationA(this.allocationA + delta);
  }

  shiftToB(delta = 5) {
    return this.setAllocationA(this.allocationA - delta);
  }

  getPowerFactorA() {
    return this.allocationA / (this.totalSupply * 0.5);
  }

  getPowerFactorB() {
    return this.allocationB / (this.totalSupply * 0.5);
  }

  getSnapshot() {
    return {
      totalSupply: this.totalSupply,
      allocationA: this.allocationA,
      allocationB: this.allocationB,
      factorA: this.getPowerFactorA(),
      factorB: this.getPowerFactorB(),
    };
  }
}
