package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.HousekeepingTask;
import com.aurelia.hotelmanager.model.HousekeepingTaskStatus;
import com.aurelia.hotelmanager.model.HousekeepingTaskType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface HousekeepingTaskRepository extends JpaRepository<HousekeepingTask, Long> {

    List<HousekeepingTask> findAllByOrderByCreatedAtDesc();

    boolean existsByRoomIdAndStatusInAndIdNot(Long roomId,
                                              Collection<HousekeepingTaskStatus> statuses,
                                              Long id);

    boolean existsByRoomIdAndTypeAndStatusIn(Long roomId,
                                             HousekeepingTaskType type,
                                             Collection<HousekeepingTaskStatus> statuses);
}
