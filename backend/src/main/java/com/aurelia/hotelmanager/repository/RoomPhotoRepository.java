package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.RoomPhoto;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RoomPhotoRepository extends JpaRepository<RoomPhoto, Long> {

    Optional<RoomPhoto> findByIdAndRoomId(Long id, Long roomId);

    @Query("""
            select p from RoomPhoto p
            where p.room.roomType.id = :roomTypeId
            order by p.room.id asc, p.displayOrder asc
            """)
    List<RoomPhoto> findRepresentativeByRoomTypeId(@Param("roomTypeId") Long roomTypeId,
                                                   Pageable pageable);
}
