-- CreateTable
CREATE TABLE "vessels" (
    "vessel_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vessel_type" TEXT NOT NULL,
    "engine_model" TEXT NOT NULL,
    "dwt" INTEGER,
    "flag_state" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vessels_pkey" PRIMARY KEY ("vessel_id")
);

-- CreateTable
CREATE TABLE "sensor_readings" (
    "reading_id" TEXT NOT NULL,
    "vessel_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL,
    "reading_source" TEXT NOT NULL DEFAULT 'sensor',
    "viscosity_cst" DOUBLE PRECISION,
    "temperature_c" DOUBLE PRECISION,
    "tan" DOUBLE PRECISION,
    "fe_ppm" DOUBLE PRECISION,
    "cu_ppm" DOUBLE PRECISION,
    "water_pct" DOUBLE PRECISION,
    "base_number" DOUBLE PRECISION,
    "engine_hours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "service_life_frac" DOUBLE PRECISION,
    "sensor_gap" BOOLEAN NOT NULL DEFAULT false,
    "oil_change_event" BOOLEAN NOT NULL DEFAULT false,
    "false_alarm_flag" BOOLEAN NOT NULL DEFAULT false,
    "scenario_tag" TEXT NOT NULL DEFAULT 'normal',
    "health_status" TEXT NOT NULL DEFAULT 'unknown',
    "days_to_replacement" DOUBLE PRECISION,
    "replacement_within_14d" BOOLEAN NOT NULL DEFAULT false,
    "sme_verified" BOOLEAN NOT NULL DEFAULT false,
    "lab_reading" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sensor_readings_pkey" PRIMARY KEY ("reading_id")
);

-- CreateTable
CREATE TABLE "model_predictions" (
    "prediction_id" TEXT NOT NULL,
    "vessel_id" TEXT NOT NULL,
    "predicted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replacement_needed" BOOLEAN NOT NULL,
    "days_to_replacement" DOUBLE PRECISION,
    "health_score" INTEGER,
    "anomaly_score" DOUBLE PRECISION,
    "alert_suppressed" BOOLEAN NOT NULL DEFAULT false,
    "confidence" DOUBLE PRECISION,
    "shap_values" JSONB,
    "model_version" TEXT NOT NULL,

    CONSTRAINT "model_predictions_pkey" PRIMARY KEY ("prediction_id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "alert_id" TEXT NOT NULL,
    "vessel_id" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "triggered_by" JSONB NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "anomaly_confidence" DOUBLE PRECISION,
    "suppressed_reason" TEXT,
    "shap_values" JSONB,
    "raised_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_at" TIMESTAMP(3),
    "acknowledged_by" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("alert_id")
);

-- CreateTable
CREATE TABLE "maintenance_schedules" (
    "schedule_id" TEXT NOT NULL,
    "vessel_id" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "time_slot" TEXT NOT NULL,
    "estimated_duration" TEXT NOT NULL DEFAULT '4 hours',
    "port_location" TEXT,
    "assigned_crew" JSONB NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_schedules_pkey" PRIMARY KEY ("schedule_id")
);

-- CreateTable
CREATE TABLE "crew_members" (
    "crew_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "availability_note" TEXT,
    "vessel_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "crew_members_pkey" PRIMARY KEY ("crew_id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'operator',
    "organisation" TEXT NOT NULL DEFAULT 'GlobalLogic',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_login" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "csv_uploads" (
    "file_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "vessel_scope" TEXT NOT NULL DEFAULT 'All vessels',
    "file_type" TEXT NOT NULL DEFAULT 'manual_upload',
    "size_bytes" INTEGER NOT NULL,
    "row_count" INTEGER NOT NULL DEFAULT 0,
    "tags" JSONB NOT NULL DEFAULT '[]',
    "uploaded_by" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "csv_uploads_pkey" PRIMARY KEY ("file_id")
);

-- CreateTable
CREATE TABLE "scenario_sessions" (
    "session_id" TEXT NOT NULL,
    "active_scenario" TEXT NOT NULL DEFAULT 'a',
    "replay_speed" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "applied_by" TEXT NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scenario_sessions_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "model_artefacts" (
    "model_id" TEXT NOT NULL,
    "model_type" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "trained_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metrics" JSONB NOT NULL,
    "file_path" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "training_rows" INTEGER NOT NULL DEFAULT 0,
    "feature_importances" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "model_artefacts_pkey" PRIMARY KEY ("model_id")
);

-- CreateTable
CREATE TABLE "verified_readings" (
    "id" TEXT NOT NULL,
    "vessel_id" TEXT NOT NULL,
    "reading_data" JSONB NOT NULL,
    "verified_by" TEXT NOT NULL,
    "verified_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_in_retrain" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "verified_readings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sensor_readings_vessel_id_recorded_at_idx" ON "sensor_readings"("vessel_id", "recorded_at");

-- CreateIndex
CREATE INDEX "sensor_readings_recorded_at_idx" ON "sensor_readings"("recorded_at");

-- CreateIndex
CREATE INDEX "sensor_readings_health_status_idx" ON "sensor_readings"("health_status");

-- CreateIndex
CREATE INDEX "model_predictions_vessel_id_predicted_at_idx" ON "model_predictions"("vessel_id", "predicted_at");

-- CreateIndex
CREATE INDEX "alerts_vessel_id_status_idx" ON "alerts"("vessel_id", "status");

-- CreateIndex
CREATE INDEX "alerts_raised_at_idx" ON "alerts"("raised_at");

-- CreateIndex
CREATE INDEX "maintenance_schedules_vessel_id_status_idx" ON "maintenance_schedules"("vessel_id", "status");

-- CreateIndex
CREATE INDEX "maintenance_schedules_scheduled_date_idx" ON "maintenance_schedules"("scheduled_date");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "model_artefacts_model_type_active_idx" ON "model_artefacts"("model_type", "active");

-- CreateIndex
CREATE UNIQUE INDEX "model_artefacts_model_type_version_key" ON "model_artefacts"("model_type", "version");

-- CreateIndex
CREATE INDEX "verified_readings_used_in_retrain_idx" ON "verified_readings"("used_in_retrain");

-- AddForeignKey
ALTER TABLE "sensor_readings" ADD CONSTRAINT "sensor_readings_vessel_id_fkey" FOREIGN KEY ("vessel_id") REFERENCES "vessels"("vessel_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "model_predictions" ADD CONSTRAINT "model_predictions_vessel_id_fkey" FOREIGN KEY ("vessel_id") REFERENCES "vessels"("vessel_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_vessel_id_fkey" FOREIGN KEY ("vessel_id") REFERENCES "vessels"("vessel_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_vessel_id_fkey" FOREIGN KEY ("vessel_id") REFERENCES "vessels"("vessel_id") ON DELETE RESTRICT ON UPDATE CASCADE;
