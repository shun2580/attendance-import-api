-- Run once by the image when it creates the database. The application and the migrations connect as "app", which
-- owns this one database and is not a superuser.
CREATE ROLE app LOGIN;
ALTER DATABASE attendance OWNER TO app;
