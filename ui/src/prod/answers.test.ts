import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { describe, expect, it } from "vitest";
import { answerStatus } from "./answers";
import { fromHex, toHex } from "./vault";

const studyA = "aa".repeat(32);
const studyB = "bb".repeat(32);
const participant = "cc".repeat(32);
const request = { study: studyA, requestSecret: "11".repeat(32) };

/** A ledger holding one answer, for `study`, under the key of `request`. */
const ledgerWith = (study: string, eligible: boolean) => {
  const key = toHex(pureCircuits.requestKey(fromHex(request.requestSecret), fromHex(studyA)));
  const answer = { study: fromHex(study), participant: fromHex(participant), eligible };
  return {
    answers: {
      member: (k: Uint8Array) => toHex(k) === key,
      lookup: () => answer,
    },
  } as unknown as Parameters<typeof answerStatus>[0];
};

describe("the researcher reading an answer", () => {
  it("waits while there is no answer", () => {
    expect(answerStatus(null, request)).toEqual({ status: "waiting", participant: null });
  });

  it("reads yes or no, and who answered, for the study asked about", () => {
    expect(answerStatus(ledgerWith(studyA, true), request)).toEqual({ status: "yes", participant });
    expect(answerStatus(ledgerWith(studyA, false), request).status).toBe("no");
  });

  it("doesn't read an answer proved for another study as yes or no", () => {
    expect(answerStatus(ledgerWith(studyB, true), request)).toEqual({
      status: "other study",
      participant: null,
    });
  });
});
