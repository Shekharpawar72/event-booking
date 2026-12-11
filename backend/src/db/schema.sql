-- Schema for the Event Ticket Booking System. Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id              SERIAL PRIMARY KEY,
  code            TEXT          NOT NULL UNIQUE,
  name            TEXT          NOT NULL,
  venue           TEXT          NOT NULL,
  category        TEXT          NOT NULL CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  date_time       TIMESTAMPTZ   NOT NULL,
  ticket_price    NUMERIC(10,2) NOT NULL CHECK (ticket_price >= 0),
  -- The CHECK is a last line of defence: seats can never go negative, even with a bug in the app.
  seats_available INTEGER       NOT NULL CHECK (seats_available >= 0),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bookings (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Deleting an event also deletes its bookings (see README for the reasoning).
  event_id    INTEGER       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tickets     INTEGER       NOT NULL CHECK (tickets >= 1),
  total_price NUMERIC(12,2) NOT NULL CHECK (total_price >= 0),
  booked_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
  status      TEXT          NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'CANCELLED')),
  cancelled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
