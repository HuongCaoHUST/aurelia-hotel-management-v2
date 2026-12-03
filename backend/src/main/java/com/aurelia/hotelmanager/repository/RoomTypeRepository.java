package com.aurelia.hotelmanager.repository;

import com.aurelia.hotelmanager.model.RoomType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RoomTypeRepository extends JpaRepository<RoomType, Long>, JpaSpecificationExecutor<RoomType> {

    Optional<RoomType> findByName(String name);

    boolean existsByName(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    boolean existsByAmenities_Id(Long amenityId);

    long countByAmenities_Id(Long amenityId);

    @Query("""
            select amenity.id, count(roomType)
            from RoomType roomType
            join roomType.amenities amenity
            group by amenity.id
            """)
    List<Object[]> countRoomTypesByAmenityId();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select roomType from RoomType roomType where roomType.id = :id")
    Optional<RoomType> findByIdForUpdate(@Param("id") Long id);
}
