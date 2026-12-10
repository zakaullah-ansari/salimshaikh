-- Support default-sort index scans on the unfiltered "All" admin tab (status omitted).

CREATE INDEX "publications_deleted_at_year_idx" ON "publications"("deleted_at", year);

CREATE INDEX "specializations_deleted_at_order_idx" ON "specializations"("deleted_at", "order");

CREATE INDEX "articles_deleted_at_published_at_idx" ON "articles"("deleted_at", published_at);

CREATE INDEX "achievements_deleted_at_order_idx" ON "achievements"("deleted_at", "order");

CREATE INDEX "blogs_deleted_at_published_at_idx" ON "blogs"("deleted_at", published_at);

CREATE INDEX "certifications_deleted_at_order_idx" ON "certifications"("deleted_at", "order");

CREATE INDEX "teaching_deleted_at_order_idx" ON "teaching"("deleted_at", "order");

CREATE INDEX "education_deleted_at_order_idx" ON "education"("deleted_at", "order");

CREATE INDEX "experience_deleted_at_order_idx" ON "experience"("deleted_at", "order");

CREATE INDEX "faqs_deleted_at_order_idx" ON "faqs"("deleted_at", "order");
