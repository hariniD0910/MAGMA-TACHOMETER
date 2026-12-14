/**
 * Activation Sequence Manager.
 * Enforces required activation order across interconnected stations/machines
 * and provides understandable feedback + recovery on wrong-order attempts.
 */
export class SequenceManager {
  constructor(requiredOrder = []) {
    this.requiredOrder = [...requiredOrder];
    this.completedSteps = [];
    this.wrongAttempts = 0;
    this.lastFeedback = 'Activate flywheels in sequence: West -> North -> East -> Console.';
    this.lastError = false;
  }

  reset(requiredOrder = this.requiredOrder) {
    this.requiredOrder = [...requiredOrder];
    this.completedSteps = [];
    this.wrongAttempts = 0;
    this.lastFeedback = 'Activate flywheels in sequence: West -> North -> East -> Console.';
    this.lastError = false;
  }

  getNextExpectedId() {
    return this.requiredOrder[this.completedSteps.length] || null;
  }

  isSequenceComplete() {
    return this.completedSteps.length >= this.requiredOrder.length;
  }

  recordActivation(stepId) {
    if (this.completedSteps.includes(stepId)) {
      this.lastFeedback = `${stepId} already engaged in sequence.`;
      this.lastError = false;
      return { ok: true, alreadyDone: true };
    }

    const expected = this.getNextExpectedId();
    if (stepId !== expected) {
      this.wrongAttempts += 1;
      this.lastError = true;
      this.lastFeedback = `Wrong sequence! Expected ${expected}, got ${stepId}.`;
      return { ok: false, expected, got: stepId, message: this.lastFeedback };
    }

    this.completedSteps.push(stepId);
    this.lastError = false;
    const next = this.getNextExpectedId();
    this.lastFeedback = next
      ? `Sequence ${this.completedSteps.length}/${this.requiredOrder.length} OK. Next: ${next}`
      : 'All sequence steps armed!';
    return { ok: true, completedCount: this.completedSteps.length };
  }
}
