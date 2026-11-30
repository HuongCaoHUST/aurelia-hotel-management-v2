package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.EmailSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface EmailSettingRepository extends JpaRepository<EmailSetting, Long> {
}
