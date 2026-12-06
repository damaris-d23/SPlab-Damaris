package ro.damaris.menubuilder.models;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.DiscriminatorColumn;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Inheritance;
import jakarta.persistence.InheritanceType;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.visitors.MenuVisitor;

@Entity
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "element_type")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Getter
@Setter
@NoArgsConstructor
public abstract class BaseElement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    protected Long id;

    public void add(BaseElement element) {
        throw new UnsupportedOperationException("Operația add nu este suportată pe acest element.");
    }

    public void remove(BaseElement element) {
        throw new UnsupportedOperationException("Operația remove nu este suportată pe acest element.");
    }

    public BaseElement get(int index) {
        throw new UnsupportedOperationException("Operația get nu este suportată pe acest element.");
    }

    public abstract void print(String indent);

    public abstract void accept(MenuVisitor visitor);
}
