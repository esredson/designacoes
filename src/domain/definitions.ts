import balancingJson from '../definitions/balancing.json'
import collisionsJson from '../definitions/collisions.json'
import frequenciesJson from '../definitions/frequencies.json'
import printedJson from '../definitions/printedSchedule.json'
import rolesJson from '../definitions/roles.json'
import sourceDocumentsJson from '../definitions/sourceDocuments.json'
import type { AssignmentId, Meeting, PredefinedId } from './types'

// The interface is in English; role names and everything printed are data, in Portuguese.
export interface AssignmentRole { id: AssignmentId; name: string; icon: 'pen' | 'microphone' | 'laptop'; defaultPeople: number; legacyIds: string[] }
export interface PredefinedRole { id: PredefinedId; name: string; fullName?: string; meeting: Meeting | 'any'; multiple?: boolean; legacyId: string }

export const ASSIGNMENTS = rolesJson.assignments as AssignmentRole[]
export const PREDEFINED = rolesJson.predefined as PredefinedRole[]
export const MAX_PEOPLE = 3
export const FREQUENCIES = frequenciesJson
export const BALANCING = balancingJson
export const SOURCE = sourceDocumentsJson
export const PRINTED = printedJson

type CollisionMap = Partial<Record<PredefinedId, AssignmentId[]>>
export const PROHIBITED = collisionsJson.prohibited as CollisionMap
export const AVOIDABLE = collisionsJson.avoidable as CollisionMap

const assignmentById = new Map(ASSIGNMENTS.map((r) => [r.id, r]))
const predefinedById = new Map(PREDEFINED.map((r) => [r.id, r]))

export const assignmentRole = (id: AssignmentId) => assignmentById.get(id)!
export const predefinedRole = (id: PredefinedId) => predefinedById.get(id)!

/** Two roles are called "Presidente"; outside a specific day the meeting has to be named. */
export const predefinedFullName = (id: PredefinedId) => predefinedRole(id).fullName ?? predefinedRole(id).name

export const rolesOfMeeting = (meeting: Meeting) =>
  PREDEFINED.filter((r) => r.meeting === meeting || r.meeting === 'any')
