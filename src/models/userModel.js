import { byId } from './dataHelpers.js'

// One aggregation returns the user plus the names of its department, campus and
// program. The old code made a second round trip for those three lookups, which
// doubled sign-in time on a remote database.
const LOOKUP_STAGES = [
  { $lookup: { from: 'departments', localField: 'departmentId', foreignField: 'id', as: 'departmentDocs' } },
  { $lookup: { from: 'campuses', localField: 'campusId', foreignField: 'id', as: 'campusDocs' } },
  { $lookup: { from: 'programs', localField: 'programId', foreignField: 'id', as: 'programDocs' } },
  {
    $addFields: {
      department: { $ifNull: [{ $first: '$departmentDocs.name' }, null] },
      campus: { $ifNull: [{ $first: '$campusDocs.name' }, null] },
      program: { $ifNull: [{ $first: '$programDocs.name' }, null] },
    },
  },
  { $project: { departmentDocs: 0, campusDocs: 0, programDocs: 0 } },
]

function toPublicUser(user, includePassword = false) {
  if (!user) return undefined
  const result = {
    id: user.id, name: user.name, email: user.email, role: user.role,
    departmentId: user.departmentId, department: user.department ?? null,
    campusId: user.campusId, campus: user.campus ?? null,
    programId: user.programId, program: user.program ?? null,
    cohort: user.cohort, availabilityDays: user.availabilityDays,
    available: user.available, status: user.status,
  }
  if (includePassword) result.passwordHash = user.passwordHash
  return result
}

async function findUser(database, match, includePassword) {
  const [user] = await database.collection('users')
    .aggregate([{ $match: match }, { $limit: 1 }, ...LOOKUP_STAGES])
    .toArray()
  return toPublicUser(user, includePassword)
}

export async function findUserById(database, id) {
  return findUser(database, byId(id))
}

export async function findUserWithPassword(database, email) {
  return findUser(database, { email: email.trim().toLowerCase() }, true)
}
