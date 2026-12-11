-- MCC Letters minimum master-data seed for cPanel/MySQL.
-- Safe to run more than once.
--
-- Purpose:
-- - Supports auth-disabled cPanel deployment user: mcc-module@ctrak.local
-- - Ensures letter creation has a default COMPANY department
-- - Ensures the trusted module user satisfies foreign keys and has admin workflow roles

SET @trusted_user_id = '00000000-0000-0000-0000-000000000001';
SET @trusted_email = 'mcc-module@ctrak.local';
SET @default_department_id = '11111111-1111-1111-1111-111111111111';

INSERT INTO users (id, email, password_hash)
VALUES (@trusted_user_id, @trusted_email, 'auth-disabled-on-cpanel')
ON DUPLICATE KEY UPDATE
  email = VALUES(email);

INSERT INTO user_roles (user_id, role)
VALUES
  (@trusted_user_id, 'ADMIN'),
  (@trusted_user_id, 'APPROVER'),
  (@trusted_user_id, 'ISSUER')
ON DUPLICATE KEY UPDATE
  role = VALUES(role);

INSERT INTO departments (id, name, context)
VALUES (@default_department_id, 'Operations', 'COMPANY')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  context = VALUES(context);

INSERT INTO user_departments (user_id, department_id)
VALUES (@trusted_user_id, @default_department_id)
ON DUPLICATE KEY UPDATE
  department_id = VALUES(department_id);

INSERT INTO letter_number_seq (id, next_val)
VALUES ('letter_number', 10001)
ON DUPLICATE KEY UPDATE
  next_val = next_val;
