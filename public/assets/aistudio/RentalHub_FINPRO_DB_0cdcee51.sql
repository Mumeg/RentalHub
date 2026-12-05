CREATE TABLE branches (
    branch_id SERIAL PRIMARY KEY,
    branch_name VARCHAR(100) NOT NULL,
    city VARCHAR(50) NOT NULL,
    address TEXT
);

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    whatsapp_number VARCHAR(20) NOT NULL,
    nik_ktp VARCHAR(16) UNIQUE NOT NULL,
    sim_number VARCHAR(20),
    role VARCHAR(20) CHECK (role IN ('Customer', 'Admin', 'Inspector')) DEFAULT 'Customer',
    verification_status VARCHAR(20) CHECK (verification_status IN ('Pending', 'Verified', 'Rejected')) DEFAULT 'Pending',
    ktp_file_url TEXT,
    sim_file_url TEXT
);

CREATE TABLE vehicle_categories (
    category_id SERIAL PRIMARY KEY,
    category_name VARCHAR(50) NOT NULL,
    vehicle_type VARCHAR(20) CHECK (vehicle_type IN ('Mobil', 'Motor')) NOT NULL
);

CREATE TABLE vehicles (
    vehicle_id SERIAL PRIMARY KEY,
    branch_id INT REFERENCES branches(branch_id),
    category_id INT REFERENCES vehicle_categories(category_id),
    brand_model VARCHAR(100) NOT NULL,
    plate_number VARCHAR(20) UNIQUE NOT NULL,
    production_year INT NOT NULL,
    transmission VARCHAR(20) NOT NULL,
    seat_capacity INT NOT NULL,
    current_odometer INT NOT NULL,
    daily_rate NUMERIC(12, 2) NOT NULL,
    deposit_amount NUMERIC(12, 2) NOT NULL,
    overtime_rate_per_hour NUMERIC(12, 2) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('Available', 'Rented', 'Maintenance')) DEFAULT 'Available'
);

CREATE TABLE drivers (
    driver_id SERIAL PRIMARY KEY,
    branch_id INT REFERENCES branches(branch_id),
    driver_name VARCHAR(100) NOT NULL,
    license_type VARCHAR(30) NOT NULL,
    daily_fee NUMERIC(12, 2) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('Available', 'On Duty')) DEFAULT 'Available'
);

CREATE TABLE addons (
    addon_id SERIAL PRIMARY KEY,
    addon_name VARCHAR(100) NOT NULL,
    pricing_type VARCHAR(20) CHECK (pricing_type IN ('per_rental', 'per_day')) NOT NULL,
    price NUMERIC(12, 2) NOT NULL
);

CREATE TABLE rentals (
    rental_id SERIAL PRIMARY KEY,
    booking_code VARCHAR(30) UNIQUE NOT NULL,
    user_id INT REFERENCES users(user_id),
    vehicle_id INT REFERENCES vehicles(vehicle_id),
    pickup_branch_id INT REFERENCES branches(branch_id),
    return_branch_id INT REFERENCES branches(branch_id),
    driver_id INT REFERENCES drivers(driver_id) NULL,
    service_type VARCHAR(20) CHECK (service_type IN ('Self-Drive', 'With Driver')) NOT NULL,
    start_datetime TIMESTAMP NOT NULL,
    end_datetime TIMESTAMP NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    rental_status VARCHAR(20) CHECK (rental_status IN ('Pending Payment', 'Active', 'Completed', 'Cancelled')) DEFAULT 'Pending Payment'
);

CREATE TABLE rental_addons (
    rental_addon_id SERIAL PRIMARY KEY,
    rental_id INT REFERENCES rentals(rental_id) ON DELETE CASCADE,
    addon_id INT REFERENCES addons(addon_id),
    quantity INT NOT NULL DEFAULT 1,
    subtotal NUMERIC(12, 2) NOT NULL
);

CREATE TABLE payments (
    payment_id SERIAL PRIMARY KEY,
    rental_id INT REFERENCES rentals(rental_id),
    payment_channel VARCHAR(30) CHECK (payment_channel IN ('QRIS', 'Transfer Bank', 'E-Wallet', 'Cash')) NOT NULL,
    amount_paid NUMERIC(12, 2) NOT NULL,
    penalty_amount NUMERIC(12, 2) DEFAULT 0,
    proof_file_url TEXT,
    payment_status VARCHAR(20) CHECK (payment_status IN ('Pending', 'Verified', 'Rejected')) DEFAULT 'Pending',
    paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE inspections (
    inspection_id SERIAL PRIMARY KEY,
    rental_id INT REFERENCES rentals(rental_id),
    inspector_id INT REFERENCES users(user_id),
    stage VARCHAR(20) CHECK (stage IN ('Pickup', 'Return')) NOT NULL,
    odometer_reading INT NOT NULL,
    fuel_percentage INT NOT NULL,
    condition_notes TEXT,
    late_hours INT DEFAULT 0,
    damage_fee NUMERIC(12, 2) DEFAULT 0,
    inspected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);