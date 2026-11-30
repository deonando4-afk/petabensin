-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Nov 28, 2026 at 04:16 AM
-- Server version: 8.4.3
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `petabensin_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `fuel_listings`
--

CREATE TABLE `fuel_listings` (
  `id` int NOT NULL,
  `merchant_id` int NOT NULL,
  `fuel_type` enum('Pertalite','Pertamax','Solar') COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` int NOT NULL,
  `in_stock` tinyint(1) NOT NULL DEFAULT '1',
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `fuel_listings`
--

INSERT INTO `fuel_listings` (`id`, `merchant_id`, `fuel_type`, `price`, `in_stock`, `updated_at`) VALUES
(1, 1, 'Pertalite', 12000, 1, '2026-11-19 09:50:24'),
(10, 14, 'Pertalite', 120000, 1, '2026-11-27 01:31:48');

-- --------------------------------------------------------

--
-- Table structure for table `merchants`
--

CREATE TABLE `merchants` (
  `id` int NOT NULL,
  `user_id` int NOT NULL,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `kecamatan` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `location` point NOT NULL SRID 4326,
  `open_time` time NOT NULL DEFAULT '06:00:00',
  `close_time` time NOT NULL DEFAULT '22:00:00',
  `verified_status` enum('unverified','verified','needs_check') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unverified',
  `is_claimed` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `merchants`
--

INSERT INTO `merchants` (`id`, `user_id`, `name`, `address`, `kecamatan`, `latitude`, `longitude`, `location`, `open_time`, `close_time`, `verified_status`, `is_claimed`, `created_at`, `updated_at`) VALUES
(1, 2, 'dfsad', 'sadefs', 'Mampang Prapatan', -2.1263320, 106.0921810, 0xe610000001010000000114234be6855a409581035aba0201c0, '06:00:00', '22:00:00', 'verified', 1, '2026-11-19 09:47:54', '2026-11-19 09:50:23'),
(2, 2, 'Pom Mini Angel', 'Desa Pagarawan, Balun Ijuk, Kec. Merawang, Kab. Bangka, Kep. Bangka Belitung 33172', 'Merawang', -2.0563186, 106.0934117, 0xe6100000010100000015241175fa855a408640892a577300c0, '06:00:00', '22:00:00', 'unverified', 0, '2026-11-19 09:58:25', '2026-11-19 09:58:25'),
(7, 2, 'Pertamini Pom Mini Bangka', 'Gg. Sirsak, Keramat, Kec. Rangkui, Kota Pangkalpinang, Kep. Bangka Belitung 33684', 'Rangkui', -2.1384976, 106.0941627, 0xe610000001010000003240fdc206865a408e9834a1a41b01c0, '00:00:00', '23:59:59', 'unverified', 0, '2026-11-19 09:58:25', '2026-11-19 09:58:25'),
(8, 2, 'Pertamini Digital TEKNIKTECH', 'Jl. Dewi Sartika No. 53, Keramat, Kec. Rangkui, Kota Pangkalpinang, Kep. Bangka Belitung 33684', 'Rangkui', -2.1384252, 106.0951407, 0xe6100000010100000030c104c916865a40bf89d7ab7e1b01c0, '00:00:00', '23:59:59', 'unverified', 0, '2026-11-19 09:58:25', '2026-11-19 09:58:25'),
(9, 2, 'Pertashop Sinar Bulan', 'Jl. Depati Hamzah, Air Itam, Kec. Bukitintan, Kota Pangkalpinang, Kep. Bangka Belitung 33684', 'Bukit Intan', -2.1468980, 106.1665818, 0xe61000000101000000f7c6b546a98a5a4050c8cedbd82c01c0, '06:00:00', '22:00:00', 'unverified', 0, '2026-11-19 09:58:25', '2026-11-19 09:58:25'),
(10, 2, 'Babel Teknik Pertamini', 'Kace Timur, Kec. Mendo Barat, Kabupaten Bangka, Kepulauan Bangka Belitung 33173', 'Mendo Barat', -2.1356538, 106.0871480, 0xe610000001010000005b7a34d593855a4000a0d4a8d11501c0, '00:00:00', '23:59:59', 'unverified', 0, '2026-11-27 01:28:31', '2026-11-27 01:28:31'),
(11, 2, 'Jefri Pom Mini', 'Jl. Hayati, Kace Timur, Kec. Mendo Barat, Kabupaten Bangka, Kepulauan Bangka Belitung 33185', 'Mendo Barat', -2.1451707, 106.0802243, 0xe610000001010000000c361a6522855a400db386414f2901c0, '06:00:00', '21:00:00', 'unverified', 0, '2026-11-27 01:28:31', '2026-11-27 01:28:31'),
(12, 2, 'Pom Mini Wulanda', 'Jl. Mentok No.25 km, Zed, Kec. Mendo Barat, Kabupaten Bangka, Kepulauan Bangka Belitung 33173', 'Mendo Barat', -2.0518758, 105.9614980, 0xe61000000101000000d84ae82e897d5a4075a103dc3d6a00c0, '05:00:00', '21:00:00', 'unverified', 0, '2026-11-27 01:28:31', '2026-11-27 01:28:31'),
(13, 2, 'Pom Mini Junaidi', 'Jl. Pangkalpinang-Muntok, Kemuja, Kec. Mendo Barat, Kabupaten Bangka, Kepulauan Bangka Belitung 33173', 'Mendo Barat', -2.0476880, 105.9557010, 0xe610000001010000004af086342a7d5a400e4b033faa6100c0, '06:00:00', '22:00:00', 'unverified', 0, '2026-11-27 01:28:31', '2026-11-27 01:28:31'),
(14, 4, 'nana', 'balun', 'Merawang', -2.0563186, 106.0934117, 0xe6100000010100000015241175fa855a408640892a577300c0, '06:00:00', '22:00:00', 'unverified', 1, '2026-11-27 01:31:39', '2026-11-27 01:31:39');

-- --------------------------------------------------------

--
-- Table structure for table `merchant_claims`
--

CREATE TABLE `merchant_claims` (
  `id` int NOT NULL,
  `merchant_id` int NOT NULL,
  `claimant_user_id` int NOT NULL,
  `business_note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('pending','approved','rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `reports`
--

CREATE TABLE `reports` (
  `id` int NOT NULL,
  `merchant_id` int NOT NULL,
  `user_id` int DEFAULT NULL,
  `report_type` enum('Stok Habis','Harga Beda','Tutup','Lokasi Salah') COLLATE utf8mb4_unicode_ci NOT NULL,
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `reviews`
--

CREATE TABLE `reviews` (
  `id` int NOT NULL,
  `merchant_id` int NOT NULL,
  `user_id` int NOT NULL,
  `rating` tinyint NOT NULL,
  `comment` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('driver','merchant') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'driver',
  `is_admin` tinyint(1) NOT NULL DEFAULT '0',
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`, `is_admin`, `phone`, `created_at`) VALUES
(1, 'fges', 'budi@driver.id', '$2b$10$i9FRGAczVCxQvBSR8glReekBUbGXNMvfnC2bUDLKz9SRhnIQ8dvt2', 'driver', 0, 'dfgf', '2026-11-19 09:46:33'),
(2, 'fges', 'sari@lapak.id', '$2b$10$gv7fa1G8PP39N1kUlqBYAOwylWgkYfrTKV8IFzhgME7wDqVqih4by', 'merchant', 0, 'dfgf', '2026-11-19 09:47:31'),
(3, 'fgsgre', 'budk@driver.id', '$2b$10$x3yCFBLpjv73UoG4dIzL7uu/lvSQv3llnyQJFRC36YgH1vgGO4stC', 'driver', 0, 'gergse', '2026-11-19 09:51:39'),
(4, 'nana', 'mamam3@gmail.com', '$2a$12$q4iaLYDKkQvdnIYcJDMbLeQRq3Aix2CUertkRSqwE7KRaV0Ng//Xe', 'merchant', 0, '0812842458732', '2026-11-27 01:31:19');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `fuel_listings`
--
ALTER TABLE `fuel_listings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_merchant_fuel` (`merchant_id`,`fuel_type`);

--
-- Indexes for table `merchants`
--
ALTER TABLE `merchants`
  ADD PRIMARY KEY (`id`),
  ADD SPATIAL KEY `idx_merchants_location` (`location`),
  ADD KEY `idx_merchants_kecamatan` (`kecamatan`),
  ADD KEY `fk_merchants_user` (`user_id`);

--
-- Indexes for table `merchant_claims`
--
ALTER TABLE `merchant_claims`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_claims_merchant` (`merchant_id`),
  ADD KEY `fk_claims_user` (`claimant_user_id`);

--
-- Indexes for table `reports`
--
ALTER TABLE `reports`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_reports_merchant_type_time` (`merchant_id`,`report_type`,`created_at`),
  ADD KEY `fk_reports_user` (`user_id`);

--
-- Indexes for table `reviews`
--
ALTER TABLE `reviews`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_driver_merchant_review` (`merchant_id`,`user_id`),
  ADD KEY `fk_reviews_user` (`user_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `fuel_listings`
--
ALTER TABLE `fuel_listings`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `merchants`
--
ALTER TABLE `merchants`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT for table `merchant_claims`
--
ALTER TABLE `merchant_claims`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `reports`
--
ALTER TABLE `reports`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `reviews`
--
ALTER TABLE `reviews`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `fuel_listings`
--
ALTER TABLE `fuel_listings`
  ADD CONSTRAINT `fk_listings_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `merchants`
--
ALTER TABLE `merchants`
  ADD CONSTRAINT `fk_merchants_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `merchant_claims`
--
ALTER TABLE `merchant_claims`
  ADD CONSTRAINT `fk_claims_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_claims_user` FOREIGN KEY (`claimant_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `reports`
--
ALTER TABLE `reports`
  ADD CONSTRAINT `fk_reports_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_reports_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `reviews`
--
ALTER TABLE `reviews`
  ADD CONSTRAINT `fk_reviews_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_reviews_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
