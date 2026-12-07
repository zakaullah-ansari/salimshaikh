export { ServiceError, assertAdmin } from "./src/errors"
export type { ServiceErrorCode } from "./src/errors"
export { systemClock } from "./src/ports"
export type { Clock, RateLimitPort, RateLimitResult } from "./src/ports"
export {
  ARGON2ID_PARAMS,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  needsPasswordRehash,
  normalizeEmail,
  verifyPassword,
} from "./src/auth/password"
export {
  ABSOLUTE_TTL_MS,
  IDLE_TTL_MS,
  IDLE_TOUCH_THRESHOLD_MS,
  ROTATE_AFTER_MS,
  SESSION_COOKIE_NAME,
  generateSessionToken,
  hashSessionToken,
  initialSessionWindow,
  isSessionExpired,
  isValidSessionTokenFormat,
  nextIdleExpiry,
  sha256Hex,
  shouldRotateSession,
  shouldTouchIdleExpiry,
} from "./src/auth/session-policy"
export {
  issueSession,
  revokeAllSessions,
  revokeSession,
  validateSession,
} from "./src/auth/session-service"
export type {
  IssuedSession,
  SessionMetadata,
  ValidatedSession,
} from "./src/auth/session-service"
export {
  INVALID_CREDENTIALS_MESSAGE,
  RATE_LIMITED_MESSAGE,
  loginRateLimitKey,
  loginWithPassword,
} from "./src/auth/login-service"
export type {
  LoginDeps,
  LoginRequestMeta,
  LoginSuccess,
} from "./src/auth/login-service"
export {
  appendAuditLog,
  auditWriteSchema,
  createPrismaAuditRepository,
  redactSensitive,
} from "./src/audit/audit-service"
export {
  AUDIT_ENTITY_CATALOG,
  getAuditEntityMeta,
  getAuditLogEntryForAdmin,
  listAuditLogs,
} from "./src/audit/audit-query-service"
export type {
  AdminAuditListResult,
  AuditActorOption,
  AuditAffectedItem,
  AuditDbClient,
  AuditEntityKind,
  AuditEntityMeta,
  AuditEntityOption,
  AuditEntryDetail,
  AuditLogSummary,
  AuditTarget,
  AuditTargetState,
} from "./src/audit/audit-query-service"
export type {
  AuditRepository,
  AuditWriteInput,
} from "./src/audit/audit-service"
export { ensureUniqueSlug, slugifyTitle } from "./src/crud/slug"
export type { SlugTakenCheck } from "./src/crud/slug"
export {
  paginateWindow,
  paginationItems,
  paginationRange,
  toPaginated,
} from "./src/crud/pagination"
export type { PaginationItem, PaginationWindow } from "./src/crud/pagination"
export {
  AUDIT_ACTION_FOR_TRANSITION,
  STATUS_TRANSITIONS,
  assertHardDeleteAllowed,
  runHardDelete,
  runRestoreFromTrash,
  runSoftDelete,
  runStatusTransition,
  transitionStatus,
} from "./src/crud/lifecycle"
export type {
  HardDeleteGuardInput,
  HardDeleteRepo,
  LifecycleRow,
  MutationOutcome,
  StatusTransition,
  StatusTransitionRepo,
  StatusTransitionResult,
  TrashRepo,
} from "./src/crud/lifecycle"
export { mapPrismaWriteError } from "./src/crud/prisma-errors"
export type { PrismaWriteErrorOptions } from "./src/crud/prisma-errors"
export { normalizeReorderItems, runReorder } from "./src/crud/reorder"
export type { ReorderEntry, ReorderRepo } from "./src/crud/reorder"
export { planBulkTransition, runBulkTransition } from "./src/crud/bulk"
export type { BulkTransitionPlan, BulkTransitionRepo } from "./src/crud/bulk"
export {
  createContentItem,
  createPrismaContentStore,
  getContentItemForAdmin,
  listAdminContent,
  textSearchClauses,
  updateContentItem,
} from "./src/crud/content-service"
export type {
  AdminContentListResult,
  AdminListConfig,
  ContentClient,
  ContentLifecycleRepo,
  ContentRow,
  ContentStatusCounts,
  ContentStore,
  ContentStoreOptions,
  PrismaContentDelegate,
  SlugOwnerLookup,
  WriteContentConfig,
} from "./src/crud/content-service"
export {
  PUBLICATION_ENTITY,
  PUBLICATION_LIST_QUERY_OPTIONS,
  countPublicationsByStatus,
  createPublication,
  createPublicationRepository,
  createPublicationStore,
  getPublicationForAdmin,
  listAdminPublications,
  listPublicPublications,
  updatePublication,
} from "./src/content/publication-service"
export type {
  AdminPublicationListResult,
  PublicationLifecycleRepo,
  PublicationStatusCounts,
} from "./src/content/publication-service"

export { defineContentModule } from "./src/crud/define-module"
export type {
  ContentModule,
  ContentModuleDefinition,
} from "./src/crud/define-module"

export {
  SPECIALIZATION_ENTITY,
  SPECIALIZATION_LIST_QUERY_OPTIONS,
  countSpecializationsByStatus,
  createSpecialization,
  createSpecializationRepository,
  createSpecializationStore,
  getSpecializationForAdmin,
  listAdminSpecializations,
  listPublicSpecializations,
  updateSpecialization,
} from "./src/content/specialization-service"
export type {
  AdminSpecializationsListResult,
  SpecializationLifecycleRepo,
  SpecializationStatusCounts,
} from "./src/content/specialization-service"
export {
  ARTICLE_ENTITY,
  ARTICLE_LIST_QUERY_OPTIONS,
  countArticlesByStatus,
  createArticle,
  createArticleRepository,
  createArticleStore,
  getArticleForAdmin,
  listAdminArticles,
  listPublicArticles,
  updateArticle,
} from "./src/content/article-service"
export type {
  AdminArticlesListResult,
  ArticleLifecycleRepo,
  ArticleStatusCounts,
} from "./src/content/article-service"
export {
  ACHIEVEMENT_ENTITY,
  ACHIEVEMENT_LIST_QUERY_OPTIONS,
  countAchievementsByStatus,
  createAchievement,
  createAchievementRepository,
  createAchievementStore,
  getAchievementForAdmin,
  listAdminAchievements,
  listPublicAchievements,
  updateAchievement,
} from "./src/content/achievement-service"
export type {
  AdminAchievementsListResult,
  AchievementLifecycleRepo,
  AchievementStatusCounts,
} from "./src/content/achievement-service"
export {
  BLOG_ENTITY,
  BLOG_LIST_QUERY_OPTIONS,
  countBlogsByStatus,
  createBlog,
  createBlogRepository,
  createBlogStore,
  getBlogForAdmin,
  listAdminBlogs,
  listPublicBlogs,
  updateBlog,
} from "./src/content/blog-service"
export type {
  AdminBlogsListResult,
  BlogLifecycleRepo,
  BlogStatusCounts,
} from "./src/content/blog-service"
export {
  CERTIFICATION_ENTITY,
  CERTIFICATION_LIST_QUERY_OPTIONS,
  countCertificationsByStatus,
  createCertification,
  createCertificationRepository,
  createCertificationStore,
  getCertificationForAdmin,
  listAdminCertifications,
  listPublicCertifications,
  updateCertification,
} from "./src/content/certification-service"
export type {
  AdminCertificationsListResult,
  CertificationLifecycleRepo,
  CertificationStatusCounts,
} from "./src/content/certification-service"
export {
  TEACHING_ENTITY,
  TEACHING_LIST_QUERY_OPTIONS,
  countTeachingByStatus,
  createTeaching,
  createTeachingRepository,
  createTeachingStore,
  getTeachingForAdmin,
  listAdminTeaching,
  listPublicTeaching,
  updateTeaching,
} from "./src/content/teaching-service"
export type {
  AdminTeachingListResult,
  TeachingLifecycleRepo,
  TeachingStatusCounts,
} from "./src/content/teaching-service"
export {
  EDUCATION_ENTITY,
  EDUCATION_LIST_QUERY_OPTIONS,
  countEducationByStatus,
  createEducation,
  createEducationRepository,
  createEducationStore,
  getEducationForAdmin,
  listAdminEducation,
  listPublicEducation,
  updateEducation,
} from "./src/content/education-service"
export type {
  AdminEducationListResult,
  EducationLifecycleRepo,
  EducationStatusCounts,
} from "./src/content/education-service"
export {
  EXPERIENCE_ENTITY,
  EXPERIENCE_LIST_QUERY_OPTIONS,
  countExperiencesByStatus,
  createExperience,
  createExperienceRepository,
  createExperienceStore,
  getExperienceForAdmin,
  listAdminExperiences,
  listPublicExperiences,
  updateExperience,
} from "./src/content/experience-service"
export type {
  AdminExperiencesListResult,
  ExperienceLifecycleRepo,
  ExperienceStatusCounts,
} from "./src/content/experience-service"
export {
  FAQ_ENTITY,
  FAQ_LIST_QUERY_OPTIONS,
  countFaqsByStatus,
  createFaq,
  createFaqRepository,
  createFaqStore,
  getFaqForAdmin,
  listAdminFaqs,
  listPublicFaqs,
  updateFaq,
} from "./src/content/faq-service"
export type {
  AdminFaqsListResult,
  FaqLifecycleRepo,
  FaqStatusCounts,
} from "./src/content/faq-service"
export { createMediaRefValidator } from "./src/crud/media-refs"
export type {
  MediaLookupClient,
  MediaLookupRow,
  MediaRefCheck,
  MediaRefKind,
} from "./src/crud/media-refs"
export { saveSingletonItem } from "./src/crud/singleton-service"
export type {
  SingletonDelegate,
  SingletonRow,
  SingletonSaveOutcome,
  SingletonWriteConfig,
} from "./src/crud/singleton-service"
export {
  PROFILE_ENTITY,
  getProfileForAdmin,
  getPublicProfile,
  saveProfile,
} from "./src/content/profile-service"
export {
  SETTINGS_ENTITY,
  getPublicSettings,
  getSettingsForAdmin,
  saveSettings,
} from "./src/content/settings-service"
export type {
  ObjectInspection,
  ObjectStoragePort,
  PresignedPut,
} from "./src/media/storage-port"
export { signUploadGrant, verifyUploadGrant } from "./src/media/upload-grant"
export type { GrantVerification } from "./src/media/upload-grant"
export {
  EMPTY_PAYLOAD_SHA256,
  amzTimestamp,
  canonicalQueryFromEntries,
  presignS3PutUrl,
  sigv4Encode,
  sigv4EncodePath,
  sigv4Sha256Hex,
  signS3Request,
} from "./src/media/sigv4"
export type { SigV4Credentials, SignedRequest } from "./src/media/sigv4"
export {
  MEDIA_ENTITY,
  UPLOAD_GRANT_TTL_SECONDS,
  buildPublicMediaUrl,
  buildUploadKey,
  confirmMediaUpload,
  findMediaReferences,
  getMediaSummaryForAdmin,
  listAdminMedia,
  listMediaForPicker,
  permanentlyDeleteMedia,
  presignMediaUpload,
  restoreMedia,
  trashMedia,
  updateMediaMetadata,
} from "./src/media/media-service"
export type {
  AdminMediaListResult,
  MediaCounts,
  MediaDbClient,
  MediaStorageDeps,
  PermanentMediaDeleteOutcome,
} from "./src/media/media-service"
