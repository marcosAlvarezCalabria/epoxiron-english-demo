\getenv demo_password EPOXIRON_DEMO_DB_PASSWORD
CREATE ROLE epoxiron_demo LOGIN PASSWORD :'demo_password';
CREATE DATABASE epoxiron_demo OWNER epoxiron_demo;
